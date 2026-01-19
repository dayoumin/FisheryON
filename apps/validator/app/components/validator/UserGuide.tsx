"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  BookOpenIcon,
  FileSpreadsheetIcon,
  DatabaseIcon,
  ShieldCheckIcon,
  ChevronDownIcon,
  InfoIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  Link,
  X,
  MessageSquare,
  FileSearchIcon
} from "lucide-react"
import { FeedbackDialog } from "./FeedbackDialog"

interface UserGuideProps {
  isOpen: boolean
  onToggle: () => void
}

export default function UserGuide({ isOpen, onToggle }: UserGuideProps) {
  const [activeSection, setActiveSection] = useState("overview")
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const databases: {
    id: string;
    name: string;
    fullName: string;
    description: string;
    coverage: string;
    features: string[];
    advantages: string;
    recommended: string;
    caution?: string;
    website: string;
  }[] = [
    {
      id: "worms",
      name: "WoRMS",
      fullName: "World Register of Marine Species",
      description: "WoRMS API를 통한 IRMNG 데이터 활용으로 전 환경 생물 검증",
      coverage: "해양, 담수, 기수, 육상 환경의 모든 생물",
      features: [
        "50만 개 이상의 생물 학명 (IRMNG 포함)",
        "분류학적 계층구조 제공 (계~속)",
        "이명(synonyms) 및 원기재명(basionym) 정보",
        "환경 구분 (해양/담수/기수/육상)",
        "AphiaID 기반 정확한 링크 제공",
        "명명자 정보 및 원기재 문헌 링크"
      ],
      advantages: "✅ 포괄적 환경 커버리지, 빠른 업데이트, 높은 정확도",
      recommended: "모든 환경의 생물 검증에 권장 (해양생물 특히 우수)",
      caution: "⚠️ WoRMS 웹사이트는 기본적으로 'Marine only'와 'Extant only' 필터가 켜져 있어, 비해양생물이나 멸종종은 필터를 해제해야 볼 수 있습니다.",
      website: "https://www.marinespecies.org/"
    },
    {
      id: "lpsn", 
      name: "LPSN",
      fullName: "List of Prokaryotic names with Standing in Nomenclature",
      description: "원핵생물(세균, 고세균) 학명의 공식 목록 (주기적으로 동기화된 데이터)",
      coverage: "모든 원핵생물 (세균 및 고세균)",
      features: [
        "공식 승인된 원핵생물 학명",
        "명명법적 상태 정보 (validly published 등)",
        "기준 균주(Type strain) 상세 정보 및 균주은행 링크",
        "분류학적 개정 이력",
        "국제 세균 명명 규약(ICNP) 준수",
        "레코드 번호 제공",
        "매주 금요일 자동 업데이트"
      ],
      advantages: "✅ 박테리아 권위 명명기관, 정확한 검증, 안정적인 서비스",
      recommended: "박테리아/고세균 검증 시 우선 권장",
      website: "https://lpsn.dsmz.de/"
    },
    {
      id: "col",
      name: "CoL",
      fullName: "Catalogue of Life",
      description: "지구상 모든 생물종의 포괄적 목록",
      coverage: "전 지구적 생물다양성 (동물, 식물, 균류, 미생물)",
      features: [
        "190만 개 이상의 생물종 정보",
        "전문가 검증된 분류 체계",
        "연간 업데이트되는 체크리스트",
        "다양한 분류군별 전문 데이터베이스 통합",
        "GBIF 등 국제기구에서 표준으로 사용"
      ],
      advantages: "✅ 포괄적 범위, 다양한 전문 DB 통합",
      recommended: "전체 생물군 검증, 기타 생물 우선 사용",
      caution: "⚠️ 최신 분류 변경사항 반영이 늦을 수 있음",
      website: "https://www.catalogueoflife.org/"
    },
    {
      id: "mbris",
      name: "MBRIS",
      fullName: "해양수산생물종목록 (Marine Biodiversity Resources Information System)",
      description: "해양수산부 소관 해양생물 및 담수생물의 국명과 학명을 연결하는 참조 데이터베이스",
      coverage: "해양생물 및 담수생물 16,216종 (2024년 기준)",
      features: [
        "한국명 ↔ 학명 양방향 검색",
        "다중 검색 지원 (쉼표, 줄바꿈 구분)",
        "해양생물, 담수생물 전문 수록",
        "어류, 갑각류, 연체동물, 극피동물 등 해양 생태계 중심",
        "검색 결과에서 학명 검증 연동 기능"
      ],
      advantages: "✅ 해양·담수생물 전문, 국명 검색 지원, 무료 이용",
      recommended: "한국 해양·담수생물의 국명 확인, 학명-국명 변환 시 사용",
      caution: "⚠️ 학명 검증 기능이 아닌 참조용 데이터입니다. 연 1-2회 수동 업데이트되므로 최신성에 제약이 있을 수 있습니다.",
      website: "https://www.mbris.kr/"
    },
    {
      id: "nibr",
      name: "국립생물자원관",
      fullName: "국가생물종목록 (National List of Species of Korea)",
      description: "한국 서식 생물의 국명과 학명을 연결하는 참조 데이터베이스",
      coverage: "한국에 서식하는 61,230종의 생물 (2024년 기준)",
      features: [
        "한국명 ↔ 학명 양방향 검색",
        "다중 검색 지원 (쉼표, 줄바꿈 구분)",
        "61,230종 포괄적 수록",
        "동물, 식물, 균류, 미생물 등 전체 분류군",
        "검색 결과에서 학명 검증 연동 기능",
        "공공누리 제1유형 라이선스"
      ],
      advantages: "✅ 한국 생물 특화, 국명 검색 지원, 무료 이용",
      recommended: "한국 생물의 국명 확인, 학명-국명 변환 시 사용",
      caution: "⚠️ 학명 검증 기능이 아닌 참조용 데이터입니다. 연 1-2회 수동 업데이트되므로 최신성에 제약이 있을 수 있습니다.",
      website: "https://species.nibr.go.kr/"
    }
  ]

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[95vh] sm:max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b">
          <div className="flex items-center gap-2">
            <BookOpenIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            <h2 className="text-lg sm:text-2xl font-bold">도움말</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowFeedbackDialog(true)}
              className="flex items-center gap-2"
              size="sm"
            >
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">의견 보내기</span>
              <span className="sm:hidden">의견</span>
            </Button>
            <Button variant="ghost" onClick={onToggle} className="h-8 w-8 p-0">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row h-[calc(95vh-80px)] sm:h-[calc(90vh-120px)]">
          {/* 사이드바 - 모바일에서는 상단에 표시 */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r bg-gray-50 p-3 md:p-4 overflow-x-auto md:overflow-y-auto">
            <nav className="flex md:flex-col gap-2 md:space-y-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
              <Button
                variant={activeSection === "overview" ? "default" : "ghost"}
                className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                onClick={() => setActiveSection("overview")}
              >
                <InfoIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">개요</span>
              </Button>
              {!isMobile && (
                <Button
                  variant={activeSection === "file-guide" ? "default" : "ghost"}
                  className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                  onClick={() => setActiveSection("file-guide")}
                >
                  <FileSpreadsheetIcon className="h-4 w-4 md:mr-2" />
                  <span className="hidden md:inline">사용 방법</span>
                </Button>
              )}
              <Button
                variant={activeSection === "databases" ? "default" : "ghost"}
                className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                onClick={() => setActiveSection("databases")}
              >
                <DatabaseIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">데이터베이스 소개</span>
              </Button>
              <Button
                variant={activeSection === "results-guide" ? "default" : "ghost"}
                className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                onClick={() => setActiveSection("results-guide")}
              >
                <FileSearchIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">검색 결과 안내</span>
              </Button>
              <Button
                variant={activeSection === "additional-links" ? "default" : "ghost"}
                className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                onClick={() => setActiveSection("additional-links")}
              >
                <Link className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">추가 데이터베이스</span>
              </Button>
              <Button
                variant={activeSection === "faq" ? "default" : "ghost"}
                className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                onClick={() => setActiveSection("faq")}
              >
                <BookOpenIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">자주 묻는 질문</span>
              </Button>
              
              <Button
                variant={activeSection === "license" ? "default" : "ghost"}
                className="flex-shrink-0 md:w-full justify-start text-xs md:text-sm px-2 md:px-4"
                onClick={() => setActiveSection("license")}
              >
                <ShieldCheckIcon className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">라이선스</span>
              </Button>
              
            </nav>
          </div>

          {/* 메인 콘텐츠 */}
          <div className="flex-1 p-4 md:p-6 overflow-y-auto">
            {activeSection === "overview" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">NIFS 학명 검증 도우미 소개</h3>
                  <div className="space-y-3 mb-3 md:mb-4">
                    <p className="text-sm md:text-base text-gray-700">
                      세계적 생물 분류 DB인 WoRMS, LPSN, CoL와 연동하여 
                      학명 유효성을 실시간 확인할 수 있는 통합검증 도구입니다.
                    </p>
                    <p className="text-sm md:text-base text-gray-700">
                      최신 분류 정보와 명명 규약에 따른 정확한 검증을 제공합니다.
                    </p>
                  </div>
                  
                  <Alert className="mb-3 md:mb-4">
                    <InfoIcon className="h-4 w-4" />
                    <AlertDescription className="text-xs md:text-sm">
                      <strong>지원 기능:</strong> 단일/대량 학명 검증, 엑셀 파일 업로드, 검증 결과 다운로드, 
                      실시간 진행 상황 표시, 분류학적 정보 제공
                    </AlertDescription>
                  </Alert>

                  <Alert className="mb-3 md:mb-4">
                    <InfoIcon className="h-4 w-4" />
                    <AlertDescription className="text-xs md:text-sm">
                      <strong>이용 제한:</strong> 사용자당 DB별 일일 1,000회 (최대 3,000회) 검색이 가능합니다.
                    </AlertDescription>
                  </Alert>

                  <div className={`grid ${isMobile ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-3 md:gap-4`}>
                    <Card>
                      <CardHeader className="p-3 md:p-6">
                        <CardTitle className="text-base md:text-lg">직접 입력</CardTitle>
                      </CardHeader>
                      <CardContent className="p-3 md:p-6 pt-0 md:pt-0">
                        <ul className="text-xs md:text-sm space-y-1">
                          <li>• 최대 30개 학명 동시 검증</li>
                          <li>• 쉼표 또는 줄바꿈으로 구분</li>
                          <li>• 즉시 결과 확인 가능</li>
                          <li>• 소량 검증에 적합</li>
                        </ul>
                      </CardContent>
                    </Card>

                    {!isMobile && (
                      <Card>
                        <CardHeader className="p-3 md:p-6">
                          <CardTitle className="text-base md:text-lg">파일 업로드</CardTitle>
                        </CardHeader>
                        <CardContent className="p-3 md:p-6 pt-0 md:pt-0">
                          <ul className="text-xs md:text-sm space-y-1">
                            <li>• 최대 1,000개 학명 처리</li>
                            <li>• CSV, Excel 파일 지원</li>
                            <li>• 배치 처리로 안전한 검증</li>
                            <li>• 대량 검증에 적합</li>
                          </ul>
                        </CardContent>
                      </Card>
                    )}

                    <Card>
                      <CardHeader className="p-3 md:p-6">
                        <CardTitle className="text-base md:text-lg">국명 검색</CardTitle>
                      </CardHeader>
                      <CardContent className="p-3 md:p-6 pt-0 md:pt-0">
                        <ul className="text-xs md:text-sm space-y-1">
                          <li>• 국립생물자원관 61,230종</li>
                          <li>• 국명/학명 양방향 검색</li>
                          <li>• 다중 검색 지원</li>
                          <li>• 학명 검증 연동</li>
                        </ul>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </div>
            )}

            {activeSection === "databases" && (
              <div className="space-y-6">
                <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">연동 데이터베이스 소개</h3>
                
                <Tabs defaultValue="worms" className="w-full">
                  <TabsList className="grid w-full grid-cols-3 md:grid-cols-5">
                    <TabsTrigger value="worms">WoRMS</TabsTrigger>
                    <TabsTrigger value="lpsn">LPSN</TabsTrigger>
                    <TabsTrigger value="col">CoL</TabsTrigger>
                    <TabsTrigger value="mbris">MBRIS</TabsTrigger>
                    <TabsTrigger value="nibr">NIBR</TabsTrigger>
                  </TabsList>
                  
                  {databases.map((db) => (
                    <TabsContent key={db.id} value={db.id} className="mt-4">
                      <Card className="border-l-4 border-l-blue-500">
                        <CardHeader className="p-3 md:p-6">
                          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                            <DatabaseIcon className="h-4 w-4 md:h-5 md:w-5" />
                            <span className="break-words">{db.name} - {db.fullName}</span>
                          </CardTitle>
                          <p className="text-xs md:text-sm text-gray-600 mt-1">{db.description}</p>
                        </CardHeader>
                        <CardContent className="space-y-3 md:space-y-4 p-3 md:p-6 pt-0 md:pt-0">
                          <div>
                            <h4 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">적용 범위</h4>
                            <p className="text-xs md:text-sm text-gray-700">{db.coverage}</p>
                          </div>
                          
                          {db.advantages && (
                            <div>
                              <h4 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">장점</h4>
                              <p className="text-xs md:text-sm text-green-700">{db.advantages}</p>
                            </div>
                          )}
                          
                          {db.recommended && (
                            <div>
                              <h4 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">권장 사용</h4>
                              <p className="text-xs md:text-sm text-gray-700">{db.recommended}</p>
                            </div>
                          )}
                          
                          {db.caution && (
                            <Alert>
                              <AlertTriangleIcon className="h-4 w-4" />
                              <AlertDescription className="text-xs md:text-sm">
                                {db.caution}
                              </AlertDescription>
                            </Alert>
                          )}
                          
                          <div>
                            <h4 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">주요 특징</h4>
                            <ul className="text-xs md:text-sm space-y-1">
                              {db.features.map((feature, index) => (
                                <li key={index} className="flex items-start gap-2">
                                  <CheckCircleIcon className="h-3 w-3 md:h-4 md:w-4 text-green-500 mt-0.5 flex-shrink-0" />
                                  {feature}
                                </li>
                              ))}
                        </ul>
                      </div>

                      <div>
                        <Button variant="outline" size="sm" asChild>
                          <a href={db.website} target="_blank" rel="noopener noreferrer">
                            공식 웹사이트 방문
                          </a>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
                ))}
              </Tabs>
              </div>
            )}

            {activeSection === "file-guide" && !isMobile && (
              <div className="space-y-6">
                <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">사용 방법</h3>

                <Tabs defaultValue="basic" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="basic">기본 사용</TabsTrigger>
                    <TabsTrigger value="file-format">파일 형식</TabsTrigger>
                    <TabsTrigger value="caution">주의사항</TabsTrigger>
                  </TabsList>

                  <TabsContent value="basic" className="space-y-4 mt-4">
                    <div>
                      <h4 className="font-semibold mb-2">직접 입력 (최대 30개)</h4>
                      <p className="text-sm text-gray-600">
                        학명을 한 줄에 하나씩 입력하거나 쉼표로 구분합니다. 데이터베이스를 선택하고 "검증하기"를 클릭하세요.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">파일 업로드 (최대 1,000개)</h4>
                      <p className="text-sm text-gray-600 mb-2">
                        CSV 또는 Excel 파일을 업로드합니다. 첫 번째 열에 학명이 있어야 합니다. 최대 10MB.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">결과 다운로드</h4>
                      <p className="text-sm text-gray-600">
                        검증 완료 후 "엑셀 다운로드" 버튼으로 유효성, 명명자, 분류 체계 등을 포함한 Excel 파일을 받을 수 있습니다.
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="file-format" className="space-y-4 mt-4">
                    <div>
                      <h4 className="font-semibold mb-2">CSV/Excel 파일 예시</h4>
                      <div className="text-xs text-gray-500 font-mono bg-gray-50 p-3 rounded">
                        Scientific Name,Notes<br/>
                        Homo sapiens,인간<br/>
                        Escherichia coli,세균<br/>
                        Pristipomoides sieboldii,어류
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">헤더 자동 인식</h4>
                      <p className="text-sm text-gray-600 mb-2">
                        다음 키워드가 포함된 컬럼을 자동으로 학명 컬럼으로 인식합니다:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded text-xs">scientific</span>
                        <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded text-xs">학명</span>
                        <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded text-xs">name</span>
                        <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded text-xs">species</span>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm text-gray-600">
                        <strong>인코딩:</strong> UTF-8 권장 (한글 포함 시 필수)<br/>
                        <strong>구분자:</strong> 쉼표(,) 사용
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="caution" className="space-y-4 mt-4">
                    <Alert>
                      <AlertTriangleIcon className="h-4 w-4" />
                      <AlertDescription className="text-sm">
                        동시 다발적 요청은 서비스 중단을 초래할 수 있습니다.
                      </AlertDescription>
                    </Alert>

                    <div className="space-y-3">
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">권장 사용법</h4>
                        <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                          <li>하나의 브라우저 탭에서만 검증 실행</li>
                          <li>진행 중인 검증 완료 대기</li>
                        </ul>
                      </div>

                      <div>
                        <h4 className="font-semibold mb-2 text-sm">피해야 할 행동</h4>
                        <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                          <li>여러 탭에서 동시 검증</li>
                          <li>진행 중 반복적인 새로고침</li>
                        </ul>
                      </div>

                      <div>
                        <h4 className="font-semibold mb-2 text-sm">대량 데이터 이용 시</h4>
                        <p className="text-sm text-gray-600">
                          대량의 데이터가 필요한 경우 각 데이터베이스 공식 웹사이트에서 직접 다운로드하고 라이선스 정책을 확인하세요.
                          본 서비스는 소량 검증 목적으로만 사용하세요.
                        </p>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            )}


            {activeSection === "results-guide" && (
              <div className="space-y-6">
                <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">검색 결과 필드 안내</h3>
                
                <Alert>
                  <InfoIcon className="h-4 w-4" />
                  <AlertDescription className="text-sm">
                    검증 결과 테이블의 각 필드에 대한 상세한 설명입니다. 데이터베이스별로 제공되는 정보가 다를 수 있습니다.
                  </AlertDescription>
                </Alert>

                <Tabs defaultValue="common" className="w-full">
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="common">공통 필드</TabsTrigger>
                    <TabsTrigger value="worms-col">WoRMS/CoL</TabsTrigger>
                    <TabsTrigger value="lpsn">LPSN</TabsTrigger>
                    <TabsTrigger value="nibr-search">국명 검색</TabsTrigger>
                  </TabsList>

                  {/* 공통 필드 */}
                  <TabsContent value="common" className="mt-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">공통 필드</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-semibold text-sm mb-1">검색어</h4>
                          <p className="text-sm text-gray-600">사용자가 입력한 원래 학명입니다.</p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">상태</h4>
                          <p className="text-sm text-gray-600">
                            • ✓ 유효: 현재 사용되는 정명(accepted name)<br/>
                            • ⚠ 이명: 다른 학명의 동의어(synonym)<br/>
                            • ✗ 없음: 데이터베이스에서 찾을 수 없음
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">유효 학명</h4>
                          <p className="text-sm text-gray-600">
                            현재 분류학적으로 인정되는 정식 학명입니다. 
                            이명으로 검색한 경우 올바른 학명이 여기에 표시됩니다.
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">결과 링크</h4>
                          <p className="text-sm text-gray-600">
                            각 데이터베이스의 해당 학명 페이지로 이동합니다. 
                            상세한 분류 정보, 참고문헌, 동의어 목록 등을 확인할 수 있습니다.
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">다른 링크</h4>
                          <p className="text-sm text-gray-600">
                            학명 옆의 "⋯" 버튼을 클릭하면 9개의 추가 데이터베이스에서 검색할 수 있습니다:
                            Wikipedia(영문/한국어), EOL, NCBI GenBank, GBIF, FishBase, AlgaeBase, PlantNet, Tree of Life
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* WoRMS/CoL 필드 */}
                  <TabsContent value="worms-col" className="mt-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">
                          WoRMS / CoL 전용 필드
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-semibold text-sm mb-1">분류 체계</h4>
                          <p className="text-sm text-gray-600">
                            계(Kingdom)부터 종(Species)까지의 전체 분류 체계를 표시합니다. 
                            생물종의 계통학적 위치를 파악할 수 있습니다.
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">이명 목록</h4>
                          <p className="text-sm text-gray-600">
                            해당 학명의 모든 동의어(synonym)를 표시합니다. 
                            과거에 사용되었거나 다른 지역에서 사용되는 이름들이 포함됩니다.
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">변경일 (WoRMS, CoL)</h4>
                          <p className="text-sm text-gray-600 bg-yellow-50 p-2 rounded">
                            <strong>주의:</strong> 이 날짜는 학명 자체의 변경뿐만 아니라 
                            관련 정보(참고문헌, 분포, 서식지 등) 수정 시에도 업데이트됩니다. 
                            따라서 학명의 유효성 변경과는 무관할 수 있습니다.
                          </p>
                          <p className="text-sm text-gray-600 mt-2">
                            <strong>💡 참고:</strong> WoRMS와 CoL의 변경일이 다를 수 있습니다. 
                            이는 각 데이터베이스의 업데이트 주기와 전문 분야가 다르기 때문입니다. 
                            예: 담수/육상생물은 CoL이 더 자주 업데이트될 수 있습니다.
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">WoRMS 웹사이트 필터</h4>
                          <p className="text-sm text-gray-600">
                            WoRMS 웹사이트는 기본적으로 다음 필터가 활성화되어 있습니다:
                          </p>
                          <ul className="list-disc list-inside text-sm text-gray-600 mt-1 ml-2">
                            <li><strong>Marine only:</strong> 해양생물만 표시 (담수/육상생물 제외)</li>
                            <li><strong>Extant only:</strong> 현존종만 표시 (멸종종 제외)</li>
                          </ul>
                          <p className="text-sm text-gray-600 mt-2">
                            비해양생물이나 멸종종을 보려면 웹사이트 상단 우측의 해당 필터를 해제해야 합니다.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* LPSN 필드 */}
                  <TabsContent value="lpsn" className="mt-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">
                          LPSN 전용 필드
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-semibold text-sm mb-1">학명 상태</h4>
                          <p className="text-sm text-gray-600">
                            유효 학명 옆의 정보(ⓘ) 아이콘에 마우스를 올리면 다음 정보를 확인할 수 있습니다:
                            • 명명법적 상태 (validly published, not validly published 등)
                            • 마지막 업데이트 날짜
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">기준 균주 (Type strain)</h4>
                          <p className="text-sm text-gray-600">
                            엑셀 다운로드 시 해당 종의 표준이 되는 균주 정보가 포함됩니다.
                            균주은행 번호와 링크가 제공됩니다 (예: DSM 3646, ATCC 33277).
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm mb-1">분류 체계</h4>
                          <p className="text-sm text-gray-600">
                            Domain &gt; Phylum &gt; Class &gt; Order &gt; Family &gt; Genus &gt; Species의
                            전체 분류 체계를 표시합니다.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* 국명 검색 필드 */}
                  <TabsContent value="nibr-search" className="mt-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">
                          국명 검색 (국가생물종목록)
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <Alert>
                          <InfoIcon className="h-4 w-4" />
                          <AlertDescription className="text-sm">
                            국립생물자원관의 「국가생물종목록」 데이터베이스를 활용한 검색 기능입니다.
                            학명 검증과는 별개의 참조 기능으로, 한국에 서식하는 생물의 국명과 학명을 연결하는 용도로 사용됩니다.
                          </AlertDescription>
                        </Alert>

                        <div>
                          <h4 className="font-semibold text-sm mb-1">데이터 출처</h4>
                          <p className="text-sm text-gray-600">
                            환경부 국립생물자원관 「국가생물종목록」 (2024년 기준 61,230종)<br/>
                            공공누리 제1유형(출처표시) 라이선스 적용
                          </p>
                        </div>

                        <div>
                          <h4 className="font-semibold text-sm mb-1">검색 가능 항목</h4>
                          <p className="text-sm text-gray-600">
                            • 국명(한글명): "참돔", "벚나무" 등<br/>
                            • 학명: "Pagrus major", "Prunus serrulata" 등<br/>
                            • 다중 검색: 쉼표 또는 줄바꿈으로 구분하여 여러 개 동시 검색
                          </p>
                        </div>

                        <div>
                          <h4 className="font-semibold text-sm mb-1">검색 결과 항목</h4>
                          <p className="text-sm text-gray-600">
                            • 학명 (Scientific name)<br/>
                            • 국명 (Korean name)<br/>
                            • 과명 (Family)<br/>
                            • 분류군 (Taxonomic group)<br/>
                            • 학명 검증 연동 버튼
                          </p>
                        </div>

                        <div>
                          <h4 className="font-semibold text-sm mb-1">사용 예시</h4>
                          <p className="text-sm text-gray-600">
                            1. 국명으로 학명 찾기: "참돔" 검색 → "Pagrus major" 확인<br/>
                            2. 학명으로 국명 찾기: "Homo sapiens" 검색 → "사람" 확인<br/>
                            3. 검색 후 학명 검증: 검색 결과에서 "검증" 버튼 클릭
                          </p>
                        </div>

                        <Alert className="border-yellow-200 bg-yellow-50">
                          <AlertTriangleIcon className="h-4 w-4 text-yellow-600" />
                          <AlertDescription className="text-sm">
                            <strong>주의:</strong> 이 데이터는 연 1-2회 수동으로 업데이트되므로 최신 분류 변경사항이
                            반영되지 않을 수 있습니다. 정확한 학명 검증은 WoRMS, LPSN, CoL 데이터베이스를 이용하세요.
                          </AlertDescription>
                        </Alert>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>

                {/* 팁 */}
                <Alert className="border-blue-200 bg-blue-50 mt-6">
                  <InfoIcon className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-sm">
                    <strong>팁:</strong> 검증 결과가 데이터베이스마다 다를 수 있습니다.
                    이는 각 데이터베이스의 업데이트 주기와 수록 범위가 다르기 때문입니다.
                    가능한 여러 데이터베이스를 확인하여 종합적으로 판단하세요.
                  </AlertDescription>
                </Alert>
              </div>
            )}


            {activeSection === "additional-links" && (
              <div className="space-y-6">
                <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">추가 데이터베이스 링크</h3>

                <Alert>
                  <InfoIcon className="h-4 w-4" />
                  <AlertDescription>
                    검증 결과 테이블에서 각 학명 옆의 <strong>"⋯" 버튼</strong>을 클릭하면 9개의 추가 데이터베이스에서 해당 학명을 검색할 수 있습니다.
                  </AlertDescription>
                </Alert>

                <div className="grid gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">📖 종합 정보 (우선순위 높음)</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <h4 className="font-semibold">Wikipedia (English)</h4>
                        <p className="text-sm text-gray-700">풍부한 생물 정보, 브라우저 번역 기능 활용 가능</p>
                      </div>
                      <div>
                        <h4 className="font-semibold">Wikipedia (한국어)</h4>
                        <p className="text-sm text-gray-700">한국 위키피디아 생물 정보</p>
                      </div>
                      <div>
                        <h4 className="font-semibold">Encyclopedia of Life (EOL)</h4>
                        <p className="text-sm text-gray-700">전문가 검증된 생물종 종합 정보</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">🧬 유전정보 & 생물다양성 데이터</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <h4 className="font-semibold">NCBI GenBank</h4>
                        <p className="text-sm text-gray-700">DNA/RNA 서열 정보, 유전자 정보</p>
                      </div>
                      <div>
                        <h4 className="font-semibold">GBIF (Global Biodiversity Information Facility)</h4>
                        <p className="text-sm text-gray-700">전 세계 생물다양성 관찰 및 분포 데이터</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">🐟 전문 분류군 데이터베이스</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <h4 className="font-semibold">FishBase</h4>
                        <p className="text-sm text-gray-700">어류 전문 데이터베이스 - 생태, 분포, 형태 정보</p>
                      </div>
                      <div>
                        <h4 className="font-semibold">AlgaeBase</h4>
                        <p className="text-sm text-gray-700">조류(藻類) 전문 데이터베이스</p>
                      </div>
                      <div>
                        <h4 className="font-semibold">PlantNet</h4>
                        <p className="text-sm text-gray-700">식물 식별 및 정보 플랫폼</p>
                      </div>
                      <div>
                        <h4 className="font-semibold">Tree of Life</h4>
                        <p className="text-sm text-gray-700">생물의 계통발생학적 관계 정보</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Alert>
                    <InfoIcon className="h-4 w-4" />
                    <AlertDescription>
                      <strong>사용 팁:</strong> 주요 검증은 WoRMS/LPSN/COL로 하고, 추가 정보가 필요할 때만 드롭다운 링크를 활용하세요. 
                      Wikipedia(영문)는 풍부한 정보를 제공하며, 브라우저 번역 기능으로 한국어로 볼 수 있습니다. 
                      각 데이터베이스는 서로 다른 목적과 정보를 제공합니다.
                    </AlertDescription>
                  </Alert>
                </div>
              </div>
            )}

            {activeSection === "license" && (
              <div className="space-y-6">
                <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">라이선스</h3>

                <Alert>
                  <InfoIcon className="h-4 w-4" />
                  <AlertDescription className="text-sm">
                    본 서비스는 아래 데이터소스를 사용합니다. 데이터 활용 시 라이선스 조건을 준수해야 합니다.
                  </AlertDescription>
                </Alert>

                <div className="grid gap-3">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">WoRMS (World Register of Marine Species)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-gray-50 p-3 rounded text-xs text-gray-600 space-y-1">
                        <div><strong>출처:</strong> Data from WoRMS (https://www.marinespecies.org)</div>
                        <div><strong>라이선스:</strong> CC BY 4.0</div>
                        <div><strong>이용:</strong> 출처 표시 시 자유 이용 (상업/비상업 모두)</div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">LPSN (List of Prokaryotic names with Standing in Nomenclature)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-gray-50 p-3 rounded text-xs text-gray-600 space-y-1">
                        <div><strong>출처:</strong> Data from LPSN (https://lpsn.dsmz.de)</div>
                        <div><strong>라이선스:</strong> CC BY-NC 4.0 변형</div>
                        <div><strong>이용:</strong> 비상업적 목적만 허용 (상업적 이용 시 DSMZ 협의 필요)</div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">CoL (Catalogue of Life)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-gray-50 p-3 rounded text-xs text-gray-600 space-y-1">
                        <div><strong>출처:</strong> Data from Catalogue of Life (https://www.catalogueoflife.org)</div>
                        <div><strong>라이선스:</strong> CC BY 4.0</div>
                        <div><strong>이용:</strong> 출처 표시 시 자유 이용 (상업적 사용 시 협의 권장)</div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">국립생물자원관 (NIBR)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-gray-50 p-3 rounded text-xs text-gray-600 space-y-1">
                        <div><strong>출처:</strong> 국립생물자원관, 국가생물종목록(2024)</div>
                        <div><strong>라이선스:</strong> 공공누리 제1유형 (출처표시)</div>
                        <div><strong>이용:</strong> 출처 표시 시 자유 이용 (상업/비상업 모두)</div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {activeSection === "faq" && (
              <div className="space-y-6">
                <h3 className="text-lg md:text-xl font-semibold mb-3 md:mb-4">자주 묻는 질문</h3>

                <div className="space-y-2">
                  {[
                    {
                      question: "검증에 얼마나 시간이 걸리나요?",
                      answer: isMobile
                        ? "직접 입력(최대 30개): 1-2분"
                        : "직접 입력(30개): 1-2분, 파일 업로드(500개): 20-30분, 1000개: 40-60분. 네트워크 상태에 따라 달라질 수 있습니다."
                    },
                    {
                      question: "어떤 데이터베이스를 선택해야 하나요?",
                      answer: "해양생물은 WoRMS, 박테리아/고세균은 LPSN, 기타 생물은 CoL을 권장합니다."
                    },
                    ...(!isMobile ? [{
                      question: "파일 업로드가 실패하는 이유는?",
                      answer: "파일 크기(10MB 초과), 형식(지원하지 않는 형식), 또는 학명 개수(1000개 초과) 때문일 수 있습니다."
                    }] : []),
                    {
                      question: "검증 중 오류가 발생하면?",
                      answer: "잠시 기다린 후 다시 시도하세요. 지속적인 오류 발생 시 학명 개수를 줄여보세요."
                    },
                    {
                      question: "결과를 어떻게 저장하나요?",
                      answer: "검증 완료 후 '엑셀 다운로드' 버튼을 클릭하면 유효성, 명명자, 분류 체계 등이 포함된 Excel 파일을 받을 수 있습니다."
                    },
                    {
                      question: "학명 형식이 잘못된 것 같아요",
                      answer: "라틴어 이명법을 따라 '속명 종명' 형식으로 작성하세요. 예: Homo sapiens, Escherichia coli"
                    },
                    {
                      question: "개인 한도가 남았는데 검색이 안 되는 이유는?",
                      answer: "시스템 전체 한도(WoRMS/CoL 각 10,000회)가 먼저 소진되었을 수 있습니다. 이는 모든 사용자가 합쳐서 사용할 수 있는 양이며, 내일 0시(한국시간)에 다시 초기화됩니다."
                    },
                    {
                      question: "결과가 캐시되나요?",
                      answer: "네, 검증된 학명은 7일간 캐시됩니다. 동일 학명 재검증 시 즉시 결과를 보여줍니다. 실시간 변동 확인이 필요한 경우 결과 링크로 원본 데이터베이스를 확인하세요."
                    },
                    {
                      question: "국명 검색 기능은 무엇인가요?",
                      answer: "국명/학명 양방향 검색 기능입니다. MBRIS(해양·담수생물 16,216종)와 NIBR(전체 생물 61,230종) 중 선택할 수 있습니다. 검색 결과에서 바로 학명 검증을 진행할 수 있습니다."
                    }
                  ].map((faq, index) => (
                    <Collapsible key={index}>
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" className="w-full justify-between p-3 h-auto text-left hover:bg-gray-50 border-b">
                          <span className="font-medium text-sm text-left">{faq.question}</span>
                          <ChevronDownIcon className="h-4 w-4 flex-shrink-0 text-gray-400" />
                        </Button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="px-3 py-2 bg-gray-50">
                        <p className="text-gray-700 text-xs md:text-sm">{faq.answer}</p>
                      </CollapsibleContent>
                    </Collapsible>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      <FeedbackDialog
        isOpen={showFeedbackDialog}
        onClose={() => setShowFeedbackDialog(false)}
      />
    </div>
  )
} 