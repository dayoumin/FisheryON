const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parse } = require('node-html-parser');
const { CookieJar } = require('tough-cookie');
const fetchCookie = require('fetch-cookie');

// 안전한 크롤링을 위한 설정
const CRAWLER_CONFIG = {
  // User-Agent: 봇임을 명시하고 연락처 포함
  userAgent: 'NIFS-ScientificNameValidator/1.0 (https://github.com/dayoumin/species_checker; bot; ecomarin@naver.com) Mozilla/5.0 compatible',

  // 요청 간 대기 시간 (밀리초)
  requestDelay: 10000, // 10초

  // 재시도 설정
  maxRetries: 3,
  retryDelay: 30000, // 30초

  // 타임아웃 설정
  timeout: 60000, // 60초

  // 접근 시간 제한 (독일 시간 기준)
  allowedHours: {
    start: 14, // 14:00 (오후 2시)
    end: 18    // 18:00 (오후 6시) - GitHub Actions 실행 시간 고려
  }
};

// 다운로드 파일 필터링 설정
const DOWNLOAD_CONFIG = {
  // 파일명에 포함되어야 하는 키워드 (하나라도 매칭되면 선택)
  keywords: ['nomenclature', 'names', 'complete', 'gss'],

  // 허용된 도메인 (보안)
  allowedDomains: ['lpsn.dsmz.de'],

  // 다운로드할 파일 확장자
  csvExtensions: ['.csv', '.tsv'],

  // 제외할 파일 확장자 (로그용)
  excelExtensions: ['.xlsx', '.xls']
};

// 지연 함수
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * 파일 확장자가 CSV/TSV인지 정확하게 확인
 * @param {string} href - 파일 URL
 * @returns {boolean}
 */
function isCSVFile(href) {
  // 프로토콜 검증 (http, https, 상대경로만 허용)
  if (href.includes(':') && !href.startsWith('http://') && !href.startsWith('https://') && !href.startsWith('/')) {
    return false; // javascript:, ftp:, file: 등 차단
  }

  const lowerHref = href.toLowerCase();
  return DOWNLOAD_CONFIG.csvExtensions.some(ext =>
    lowerHref.endsWith(ext) ||           // data.csv
    lowerHref.includes(`${ext}?`)        // data.csv?t=123
  );
}

/**
 * 파일 확장자가 Excel인지 확인 (로그용)
 * @param {string} href - 파일 URL
 * @returns {boolean}
 */
function isExcelFile(href) {
  const lowerHref = href.toLowerCase();
  return DOWNLOAD_CONFIG.excelExtensions.some(ext =>
    lowerHref.endsWith(ext) ||           // data.xlsx
    lowerHref.includes(`${ext}?`)        // data.xlsx?t=123
  );
}

/**
 * 파일명에 다운로드 키워드가 포함되어 있는지 확인
 * @param {string} text - 링크 텍스트
 * @returns {boolean}
 */
function hasDownloadKeyword(text) {
  if (!text) return false;
  const lowerText = text.toLowerCase();
  return DOWNLOAD_CONFIG.keywords.some(keyword => lowerText.includes(keyword));
}

/**
 * URL이 허용된 도메인인지 확인 (보안)
 * @param {string} url - 검증할 URL
 * @returns {boolean}
 */
function isAllowedDomain(url) {
  try {
    const parsed = new URL(url);
    return DOWNLOAD_CONFIG.allowedDomains.includes(parsed.hostname);
  } catch {
    // 상대 URL인 경우 (파싱 실패) true 반환
    return true;
  }
}

/**
 * 상대 URL을 절대 URL로 변환
 * @param {string} href - 원본 URL
 * @returns {string}
 */
function toAbsoluteURL(href) {
  if (href.startsWith('http')) {
    // 절대 URL인 경우 도메인 검증
    if (!isAllowedDomain(href)) {
      console.warn(`⚠️ 허용되지 않은 도메인: ${href}`);
      return null;
    }
    return href;
  }
  // 상대 URL은 LPSN 도메인으로 변환
  return `https://lpsn.dsmz.de${href}`;
}

// 현재 시간이 접근 허용 시간인지 확인
function isAllowedTime() {
  // 환경변수로 시간 제한 우회 가능 (테스트용)
  if (process.env.SKIP_TIME_CHECK === 'true') {
    console.log('시간 제한 확인 건너뜀 (SKIP_TIME_CHECK=true)');
    return true;
  }
  
  
  const now = new Date();
  const germanyTime = new Date(now.toLocaleString("en-US", {timeZone: "Europe/Berlin"}));
  const hour = germanyTime.getHours();
  
  const { start, end } = CRAWLER_CONFIG.allowedHours;
  const isAllowed = hour >= start && hour < end;
  
  console.log(`독일 현재 시간: ${germanyTime.toLocaleString('ko-KR')}`);
  console.log(`접근 허용 시간: ${start}:00 - ${end}:00`);
  console.log(`접근 가능 여부: ${isAllowed ? '가능' : '불가능'}`);
  
  return isAllowed;
}

// robots.txt 확인
async function checkRobotsTxt() {
  try {
    console.log('robots.txt 확인 중...');
    const response = await fetch('https://lpsn.dsmz.de/robots.txt', {
      headers: {
        'User-Agent': CRAWLER_CONFIG.userAgent
      },
      timeout: CRAWLER_CONFIG.timeout
    });
    
    if (response.ok) {
      const robotsTxt = await response.text();
      console.log('robots.txt 내용:');
      console.log(robotsTxt);
      
      // 간단한 robots.txt 파싱
      if (robotsTxt.includes('Disallow: /downloads')) {
        console.warn('⚠️ 경고: robots.txt에서 /downloads 접근을 제한하고 있습니다.');
        return false;
      }
      
      // Crawl-delay 확인
      const crawlDelayMatch = robotsTxt.match(/Crawl-delay:\s*(\d+)/i);
      if (crawlDelayMatch) {
        const crawlDelay = parseInt(crawlDelayMatch[1]) * 1000;
        console.log(`Crawl-delay 발견: ${crawlDelay}ms`);
        CRAWLER_CONFIG.requestDelay = Math.max(CRAWLER_CONFIG.requestDelay, crawlDelay);
      }
    }
    
    return true;
  } catch (error) {
    console.error('robots.txt 확인 실패:', error.message);
    return true; // 실패 시 계속 진행
  }
}

// 쿠키 저장소 초기화
const cookieJar = new CookieJar();
const fetchWithCookies = fetchCookie(fetch, cookieJar);

// Puppeteer 로그인 모듈 가져오기
const { loginWithPuppeteer, convertPuppeteerCookiesToJar, downloadFilesWithPuppeteer } = require('./puppeteer-login');

// LPSN 로그인 및 다운로드 페이지 HTML 가져오기 (Puppeteer 기반)
async function loginAndGetDownloadPage() {
  const email = process.env.LPSN_EMAIL;
  const password = process.env.LPSN_PASSWORD;

  if (!email || !password) {
    throw new Error('LPSN_EMAIL 또는 LPSN_PASSWORD 환경 변수가 설정되지 않았습니다.');
  }

  try {
    // Puppeteer로 로그인하여 쿠키 및 다운로드 페이지 HTML 획득
    const { cookies, downloadPageHtml } = await loginWithPuppeteer(email, password);

    // Puppeteer 쿠키를 fetch-cookie CookieJar로 변환
    convertPuppeteerCookiesToJar(cookies, cookieJar);

    console.log('✓ LPSN 로그인 및 다운로드 페이지 획득 성공 (Puppeteer)');
    return downloadPageHtml;

  } catch (error) {
    console.error('LPSN 로그인 실패:', error.message);
    throw error;
  }
}

// 안전한 fetch 래퍼
async function safeFetch(url, options = {}) {
  const defaultOptions = {
    headers: {
      'User-Agent': CRAWLER_CONFIG.userAgent,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'DNT': '1'
    },
    timeout: CRAWLER_CONFIG.timeout,
    compress: true,
    ...options
  };
  
  let lastError;
  
  for (let attempt = 1; attempt <= CRAWLER_CONFIG.maxRetries; attempt++) {
    try {
      console.log(`요청 시도 ${attempt}/${CRAWLER_CONFIG.maxRetries}: ${url}`);
      
      const response = await fetchWithCookies(url, defaultOptions);
      
      // 상태 코드 확인
      if (response.status === 429) {
        console.error('⚠️ 429 Too Many Requests - 요청 제한에 걸렸습니다.');
        // Retry-After 헤더 확인
        const retryAfter = response.headers.get('Retry-After');
        if (retryAfter) {
          const waitTime = parseInt(retryAfter) * 1000;
          console.log(`${waitTime}ms 후 재시도...`);
          await delay(waitTime);
          continue;
        }
      }
      
      if (response.status === 403) {
        console.error('⚠️ 403 Forbidden - 접근이 거부되었습니다.');
        throw new Error('Access forbidden');
      }
      
      if (!response.ok && attempt < CRAWLER_CONFIG.maxRetries) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response;
      
    } catch (error) {
      lastError = error;
      console.error(`요청 실패 (시도 ${attempt}):`, error.message);
      
      if (attempt < CRAWLER_CONFIG.maxRetries) {
        const waitTime = CRAWLER_CONFIG.retryDelay * attempt;
        console.log(`${waitTime}ms 후 재시도...`);
        await delay(waitTime);
      }
    }
  }
  
  throw lastError;
}

// LPSN 다운로드 페이지에서 파일 정보 추출
async function getDownloadLinks() {
  try {
    // 시간 확인
    if (!isAllowedTime()) {
      console.log('접근 허용 시간이 아닙니다. 독일 시간 14:00-17:00 사이에 다시 시도하세요.');
      return [];
    }

    // robots.txt 확인
    const robotsOk = await checkRobotsTxt();
    if (!robotsOk) {
      console.log('robots.txt 규칙에 따라 크롤링을 중단합니다.');
      return [];
    }

    // 로그인 및 다운로드 페이지 HTML 가져오기 (Puppeteer)
    const html = await loginAndGetDownloadPage();

    // 로그인 페이지로 리다이렉트되었는지 확인
    if (html.includes('login') && html.includes('password')) {
      throw new Error('다운로드 페이지 접근 실패: 로그인이 필요합니다.');
    }

    // HTML 내용 일부 출력 (디버깅용)
    console.log('HTML 길이:', html.length);
    console.log('다운로드 페이지 접속 성공');
    
    const root = parse(html);
    
    // 모든 링크 확인
    const allLinks = root.querySelectorAll('a');
    console.log(`페이지의 모든 링크 수: ${allLinks.length}`);
    
    // 다운로드 링크 찾기
    const downloadLinks = [];
    const linkElements = root.querySelectorAll('a[href*=".csv"], a[href*=".xls"], a[href*=".xlsx"], a[href*=".tsv"]');
    
    console.log(`총 ${linkElements.length}개의 파일 링크를 찾았습니다.`);
    
    linkElements.forEach(link => {
      const href = link.getAttribute('href');
      const text = link.textContent.trim();

      console.log(`- 발견된 링크: ${text} (${href})`);

      // 키워드 매칭 확인
      if (!href || !hasDownloadKeyword(text)) {
        return;
      }

      // CSV/TSV 파일만 다운로드 (Excel 제외)
      if (isCSVFile(href)) {
        const fullUrl = toAbsoluteURL(href);

        // 도메인 검증 실패 시 건너뜀
        if (!fullUrl) {
          return;
        }

        downloadLinks.push({
          name: text,
          url: fullUrl,
          filename: path.basename(fullUrl.split('?')[0])
        });
        console.log(`  ✓ CSV 파일 선택됨`);
      } else if (isExcelFile(href)) {
        console.log(`  ⊗ Excel 파일 건너뜀 (CSV 우선)`);
      }
    });
    
    console.log(`✓ ${downloadLinks.length}개의 다운로드 링크를 선택했습니다.`);
    return downloadLinks;
    
  } catch (error) {
    console.error('다운로드 페이지 접근 실패:', error);
    throw error;
  }
}

// 파일 다운로드 (안전 모드)
async function downloadFile(url, outputPath) {
  console.log(`다운로드 대기 중 (${CRAWLER_CONFIG.requestDelay}ms)...`);
  await delay(CRAWLER_CONFIG.requestDelay);
  
  const response = await safeFetch(url);
  
  if (!response.ok) {
    throw new Error(`Download failed: ${response.status}`);
  }
  
  const buffer = await response.buffer();
  fs.writeFileSync(outputPath, buffer);
  
  console.log(`✓ 다운로드 완료: ${path.basename(outputPath)}`);
  return outputPath;
}

// 메타데이터 관리
const METADATA_FILE = path.join(__dirname, 'download-metadata.json');

function loadMetadata() {
  try {
    if (fs.existsSync(METADATA_FILE)) {
      return JSON.parse(fs.readFileSync(METADATA_FILE, 'utf8'));
    }
  } catch (error) {
    console.error('메타데이터 로드 실패:', error);
  }
  return {};
}

function saveMetadata(metadata) {
  fs.writeFileSync(METADATA_FILE, JSON.stringify(metadata, null, 2));
}

// 파일 해시 계산
function calculateFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    
    stream.on('data', data => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

// 메인 함수
async function main() {
  console.log('=== LPSN 안전 크롤러 시작 ===');
  console.log(`User-Agent: ${CRAWLER_CONFIG.userAgent}`);
  console.log(`요청 간격: ${CRAWLER_CONFIG.requestDelay}ms`);
  console.log('');
  
  try {
    // 시간 확인
    if (!isAllowedTime()) {
      console.error('❌ 접근 허용 시간이 아니므로 워크플로우를 중단합니다.');
      process.exit(1);
    }

    // robots.txt 확인
    const robotsOk = await checkRobotsTxt();
    if (!robotsOk) {
      console.log('robots.txt 규칙에 따라 크롤링을 중단합니다.');
      return;
    }

    // 다운로드 링크 가져오기
    const links = await getDownloadLinks();

    if (links.length === 0) {
      console.log('다운로드할 파일이 없습니다.');
      return;
    }

    // 다운로드 디렉토리 생성 및 기존 파일 삭제
    const downloadDir = path.join(__dirname, 'downloads');
    if (!fs.existsSync(downloadDir)) {
      fs.mkdirSync(downloadDir, { recursive: true });
    } else {
      // 기존 다운로드 파일 삭제 (새로운 데이터로 완전 교체)
      console.log('기존 다운로드 파일 삭제 중...');
      const existingFiles = fs.readdirSync(downloadDir);

      existingFiles.forEach(file => {
        const filePath = path.join(downloadDir, file);

        // 경로 검증 (보안 강화)
        if (!filePath.startsWith(downloadDir)) {
          console.warn(`⚠️ 경고: 경로 순회 시도 감지 - ${file}`);
          return;
        }

        try {
          const stat = fs.statSync(filePath);

          if (stat.isDirectory()) {
            // 디렉토리는 재귀 삭제
            fs.rmSync(filePath, { recursive: true, force: true });
            console.log(`  - 디렉토리 삭제됨: ${file}`);
          } else {
            // 파일 삭제
            fs.unlinkSync(filePath);
            console.log(`  - 삭제됨: ${file}`);
          }
        } catch (error) {
          // 삭제 실패 시 경고만 출력하고 계속 진행
          console.warn(`⚠️ 파일 삭제 실패 (${file}): ${error.message}`);
        }
      });
    }

    // Puppeteer로 로그인 및 파일 다운로드
    const email = process.env.LPSN_EMAIL;
    const password = process.env.LPSN_PASSWORD;

    if (!email || !password) {
      throw new Error('LPSN_EMAIL 또는 LPSN_PASSWORD 환경 변수가 설정되지 않았습니다.');
    }

    console.log('');
    console.log('Puppeteer로 파일 다운로드 시작...');
    const downloadedFiles = await downloadFilesWithPuppeteer(email, password, links, downloadDir);

    // 메타데이터 업데이트 (실제 다운로드된 파일 정보 사용)
    const metadata = loadMetadata();
    let downloadCount = 0;

    for (const file of downloadedFiles) {
      const outputPath = path.join(downloadDir, file.actualFilename); // 실제 파일명 사용
      if (fs.existsSync(outputPath)) {
        const hash = await calculateFileHash(outputPath);
        metadata[file.actualFilename] = { // 실제 파일명으로 키 생성
          originalFilename: file.filename, // 원본 파일명 보존
          actualFilename: file.actualFilename,
          url: file.url,
          downloadedAt: file.downloadedAt,
          hash: hash
        };
        downloadCount++;
      }
    }

    saveMetadata(metadata);

    console.log('');
    console.log(`=== 완료: ${downloadCount}개 파일 다운로드 ===`);

    // GitHub Actions 출력 (GITHUB_OUTPUT 사용)
    if (downloadCount > 0) {
      const ghaOut = process.env.GITHUB_OUTPUT;
      try {
        if (ghaOut) {
          fs.appendFileSync(ghaOut, `files_updated=true\n`);
          fs.appendFileSync(ghaOut, `download_count=${downloadCount}\n`);
        } else {
          console.log('files_updated=true');
          console.log(`download_count=${downloadCount}`);
        }
      } catch (e) {
        console.warn('Failed to write GITHUB_OUTPUT:', e.message);
        console.log('files_updated=true');
        console.log(`download_count=${downloadCount}`);
      }
    }
    
  } catch (error) {
    console.error('크롤러 오류:', error);
    process.exit(1);
  }
}

// 실행
if (require.main === module) {
  main();
}

module.exports = {
  getDownloadLinks,
  downloadFile,
  isAllowedTime,
  // 테스트용 함수 export
  isCSVFile,
  isExcelFile,
  hasDownloadKeyword,
  isAllowedDomain,
  toAbsoluteURL
};
