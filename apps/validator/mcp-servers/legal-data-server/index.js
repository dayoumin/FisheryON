#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
    CallToolRequestSchema,
    ErrorCode,
    ListToolsRequestSchema,
    McpError,
} from '@modelcontextprotocol/sdk/types.js';
import axios from 'axios';
import * as cheerio from 'cheerio';
import iconv from 'iconv-lite';

// 법제처 API 설정
const LAW_API_BASE_URL = 'https://www.law.go.kr/DRF/lawService.do';

// 한국법제처 MCP 서버
class LegalDataServer {
  constructor() {
    this.server = new Server(
      {
        name: 'legal-data-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
  }

  setupToolHandlers() {
    // 사용 가능한 도구 목록
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'get_endangered_species',
          description: '멸종위기야생생물 목록을 야생생물보호법 시행규칙 별표에서 가져옵니다',
          inputSchema: {
            type: 'object',
            properties: {
              grade: {
                type: 'string',
                description: '멸종위기등급 (1급 또는 2급)',
                enum: ['1급', '2급', '전체'],
                default: '전체'
              }
            }
          }
        },
        {
          name: 'get_export_restricted_species',
          description: '국외반출승인대상생물자원 목록을 생물다양성보전법 시행규칙 별표에서 가져옵니다',
          inputSchema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                description: '생물자원 분류 (동물, 식물, 미생물 등)',
                enum: ['동물', '식물', '미생물', '전체'],
                default: '전체'
              }
            }
          }
        },
        {
          name: 'get_marine_protected_species',
          description: '해양보호대상생물 목록을 해양생태계 보전 및 관리에 관한 법률 시행규칙 별표에서 가져옵니다',
          inputSchema: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                description: '해양보호대상생물 유형',
                enum: ['해양보호대상생물', '해양보호구역서식종', '전체'],
                default: '전체'
              }
            }
          }
        },
        {
          name: 'get_natural_monuments',
          description: '천연기념물 지정 동식물 목록을 문화재보호법에서 가져옵니다',
          inputSchema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                description: '천연기념물 분류',
                enum: ['동물', '식물', '지질광물', '전체'],
                default: '전체'
              }
            }
          }
        },
        {
          name: 'check_law_updates',
          description: '생물 관련 법률의 최신 개정사항을 확인합니다',
          inputSchema: {
            type: 'object',
            properties: {
              lawName: {
                type: 'string',
                description: '법률 이름',
                enum: [
                  '야생생물 보호 및 관리에 관한 법률',
                  '생물다양성보전법',
                  '해양생태계 보전 및 관리에 관한 법률',
                  '문화재보호법',
                  '수산자원보호법',
                  '전체'
                ],
                default: '전체'
              },
              days: {
                type: 'number',
                description: '확인할 기간 (일)',
                default: 30
              }
            }
          }
        },
        {
          name: 'parse_legal_document',
          description: '법률 문서에서 종 목록을 파싱합니다',
          inputSchema: {
            type: 'object',
            properties: {
              lawId: {
                type: 'string',
                description: '법률 ID (예: 000123)',
                required: true
              },
              clauseId: {
                type: 'string',
                description: '조항 ID (예: 별표1)',
                required: true
              }
            }
          }
        }
      ],
    }));

    // 도구 실행 핸들러
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'get_endangered_species':
            return await this.getEndangeredSpecies(args.grade);
          case 'get_export_restricted_species':
            return await this.getExportRestrictedSpecies(args.category);
          case 'get_marine_protected_species':
            return await this.getMarineProtectedSpecies(args.type);
          case 'get_natural_monuments':
            return await this.getNaturalMonuments(args.category);
          case 'check_law_updates':
            return await this.checkLawUpdates(args.lawName, args.days);
          case 'parse_legal_document':
            return await this.parseLegalDocument(args.lawId, args.clauseId);
          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        console.error(`Error executing tool ${name}:`, error);
        throw new McpError(
          ErrorCode.InternalError,
          `Tool execution failed: ${error.message}`
        );
      }
    });
  }

  // 멸종위기야생생물 목록 가져오기
  async getEndangeredSpecies(grade = '전체') {
    try {
      // 야생생물보호법 시행규칙 별표 1, 2
      const lawId = '004987'; // 야생생물 보호 및 관리에 관한 법률 시행규칙
      
      const speciesList = [];
      
      // 별표 1 (제1급 멸종위기야생생물)
      if (grade === '1급' || grade === '전체') {
        const grade1Species = await this.parseLegalClause(lawId, '별표1');
        speciesList.push(...grade1Species.map(species => ({
          ...species,
          grade: '1급',
          law: '야생생물보호법'
        })));
      }
      
      // 별표 2 (제2급 멸종위기야생생물)
      if (grade === '2급' || grade === '전체') {
        const grade2Species = await this.parseLegalClause(lawId, '별표2');
        speciesList.push(...grade2Species.map(species => ({
          ...species,
          grade: '2급',
          law: '야생생물보호법'
        })));
      }
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              data: speciesList,
              count: speciesList.length,
              lastUpdated: new Date().toISOString()
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message
            }, null, 2)
          }
        ]
      };
    }
  }

  // 국외반출승인대상생물자원 목록 가져오기
  async getExportRestrictedSpecies(category = '전체') {
    try {
      const lawId = '005421'; // 생물자원의 국외반출승인 등에 관한 규정
      const speciesList = await this.parseLegalClause(lawId, '별표1');
      
      const filteredList = category === '전체' 
        ? speciesList 
        : speciesList.filter(species => species.category === category);
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              data: filteredList.map(species => ({
                ...species,
                law: '생물다양성보전법'
              })),
              count: filteredList.length,
              lastUpdated: new Date().toISOString()
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message
            }, null, 2)
          }
        ]
      };
    }
  }

  // 해양보호대상생물 목록 가져오기
  async getMarineProtectedSpecies(type = '전체') {
    try {
      const lawId = '010651'; // 해양생태계 보전 및 관리에 관한 법률 시행규칙
      const speciesList = await this.parseLegalClause(lawId, '별표1');
      
      const filteredList = type === '전체' 
        ? speciesList 
        : speciesList.filter(species => species.type === type);
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              data: filteredList.map(species => ({
                ...species,
                law: '해양생태계 보전법'
              })),
              count: filteredList.length,
              lastUpdated: new Date().toISOString()
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message
            }, null, 2)
          }
        ]
      };
    }
  }

  // 천연기념물 목록 가져오기
  async getNaturalMonuments(category = '전체') {
    try {
      // 천연기념물은 문화재청에서 별도 관리
      const speciesList = await this.fetchNaturalMonuments();
      
      const filteredList = category === '전체' 
        ? speciesList 
        : speciesList.filter(species => species.category === category);
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              data: filteredList.map(species => ({
                ...species,
                law: '문화재보호법'
              })),
              count: filteredList.length,
              lastUpdated: new Date().toISOString()
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message
            }, null, 2)
          }
        ]
      };
    }
  }

  // 법률 개정사항 확인
  async checkLawUpdates(lawName = '전체', days = 30) {
    try {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() - days);
      const dateStr = targetDate.toISOString().split('T')[0];
      
      const lawMappings = {
        '야생생물 보호 및 관리에 관한 법률': '004986',
        '생물다양성보전법': '005343',
        '해양생태계 보전 및 관리에 관한 법률': '010652',
        '문화재보호법': '018403',
        '수산자원보호법': '008912'
      };
      
      const updates = [];
      
      const targetLaws = lawName === '전체' 
        ? Object.values(lawMappings)
        : [lawMappings[lawName]];
      
      for (const lawId of targetLaws) {
        const response = await axios.get(
          `${LAW_API_BASE_URL}?target=lawDetail&lawId=${lawId}`
        );
        
        if (response.data && response.data.lastUpdate) {
          const lastUpdate = new Date(response.data.lastUpdate);
          if (lastUpdate >= targetDate) {
            updates.push({
              lawId,
              lawName: Object.keys(lawMappings).find(key => lawMappings[key] === lawId),
              lastUpdate: response.data.lastUpdate,
              changes: response.data.recentChanges || []
            });
          }
        }
      }
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              data: updates,
              count: updates.length,
              checkedDate: new Date().toISOString()
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message
            }, null, 2)
          }
        ]
      };
    }
  }

  // 법률 문서 파싱
  async parseLegalDocument(lawId, clauseId) {
    try {
      const speciesList = await this.parseLegalClause(lawId, clauseId);
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              data: speciesList,
              count: speciesList.length,
              lawId,
              clauseId
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message
            }, null, 2)
          }
        ]
      };
    }
  }

  // 법률 조항 파싱 (내부 헬퍼 함수)
  async parseLegalClause(lawId, clauseId) {
    try {
      // 법제처 API 호출
      const response = await axios.get(
        `${LAW_API_BASE_URL}?target=prec&lawId=${lawId}&clauseId=${clauseId}`,
        {
          responseType: 'arraybuffer',
          headers: {
            'Accept': 'application/xml, text/xml'
          }
        }
      );
      
      // 인코딩 변환 (EUC-KR → UTF-8)
      const xmlContent = iconv.decode(response.data, 'EUC-KR');
      const $ = cheerio.load(xmlContent, { xmlMode: true });
      
      const speciesList = [];
      
      // XML 파싱 로직 (법제처 XML 구조에 맞게 조정)
      $('prec').each((index, element) => {
        const $prec = $(element);
        const text = $prec.text().trim();
        
        // 학명과 국명 추출 패턴
        const scientificNameMatch = text.match(/[A-Z][a-z]+(?:\s+[a-z]+)*\s+[A-Z][a-z]+(?:\s+[a-z]+)*/);
        const koreanNameMatch = text.match(/[가-힣]+(?:\s*[가-힣]+)*/);
        
        if (scientificNameMatch) {
          speciesList.push({
            scientificName: scientificNameMatch[0],
            koreanName: koreanNameMatch ? koreanNameMatch[0] : null,
            fullText: text,
            category: this.categorizeSpecies(text),
            source: `법제처 ${lawId} ${clauseId}`
          });
        }
      });
      
      return speciesList;
    } catch (error) {
      console.error('법률 조항 파싱 실패:', error);
      throw new Error(`법률 조항 파싱 실패: ${error.message}`);
    }
  }

  // 천연기념물 데이터 가져오기 (문화재청)
  async fetchNaturalMonuments() {
    try {
      // 문화재청 천연기념물 목록 API 또는 웹 스크래핑
      const response = await axios.get('https://www.cha.go.kr/cop/bbs/SelectBoardArticle.do?bbsId=BBSMSTR_1034');
      const $ = cheerio.load(response.data);
      
      const monuments = [];
      
      $('.board-list tr').each((index, element) => {
        const $row = $(element);
        const designation = $row.find('td:nth-child(1)').text().trim();
        const name = $row.find('td:nth-child(2)').text().trim();
        const location = $row.find('td:nth-child(3)').text().trim();
        const date = $row.find('td:nth-child(4)').text().trim();
        
        if (designation && name) {
          monuments.push({
            designation,
            name,
            location,
            designationDate: date,
            category: this.categorizeNaturalMonument(name),
            source: '문화재청'
          });
        }
      });
      
      return monuments;
    } catch (error) {
      console.error('천연기념물 데이터 가져오기 실패:', error);
      throw new Error(`천연기념물 데이터 가져오기 실패: ${error.message}`);
    }
  }

  // 종 분류 (헬퍼 함수)
  categorizeSpecies(text) {
    if (/포유류|새|조류|어류|양서류|파충류|곤충/.test(text)) return '동물';
    if (/식물|수목|초본|목본|식생/.test(text)) return '식물';
    if (/균류|박테리아|미생물/.test(text)) return '미생물';
    return '기타';
  }

  // 천연기념물 분류 (헬퍼 함수)
  categorizeNaturalMonument(name) {
    if (/나무|식물|수목|초본|목본/.test(name)) return '식물';
    if (/^[가-힣]*동물/.test(name) || /새|물고기|곤충/.test(name)) return '동물';
    if (/[가-힣]*동굴|[가-힣]*섬|[가-힣]*폭포|[가-힣]*계곡/.test(name)) return '지질광물';
    return '기타';
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Legal Data MCP server running on stdio');
  }
}

// 서버 실행
const server = new LegalDataServer();
server.run().catch(console.error);