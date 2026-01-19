"use client"

import { useState } from "react"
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
  FileSearchIcon,
  BellIcon,
  RotateCcwIcon,
  TrendingUpIcon
} from "lucide-react"
import { FeedbackDialog } from "../validator/FeedbackDialog"

interface DesktopUserGuideProps {
  isOpen: boolean
  onToggle: () => void
}

export default function DesktopUserGuide({ isOpen, onToggle }: DesktopUserGuideProps) {
  const [activeSection, setActiveSection] = useState("overview")
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false)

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
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b dark:border-gray-700">
          <div className="flex items-center gap-2">
            <BookOpenIcon className="h-6 w-6" />
            <h2 className="text-2xl font-bold dark:text-white">도움말 (데스크탑 버전)</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowFeedbackDialog(true)}
              className="flex items-center gap-2"
              size="sm"
            >
              <MessageSquare className="h-4 w-4" />
              의견 보내기
            </Button>
            <Button variant="ghost" onClick={onToggle} className="h-8 w-8 p-0">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <div className="flex h-[calc(90vh-120px)]">
          {/* 사이드바 */}
          <div className="w-64 border-r dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-4 overflow-y-auto">
            <nav className="space-y-2">
              <Button
                variant={activeSection === "overview" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("overview")}
              >
                <InfoIcon className="h-4 w-4 mr-2" />
                개요
              </Button>
              <Button
                variant={activeSection === "desktop-features" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("desktop-features")}
              >
                <TrendingUpIcon className="h-4 w-4 mr-2" />
                데스크탑 전용 기능
              </Button>
              <Button
                variant={activeSection === "file-guide" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("file-guide")}
              >
                <FileSpreadsheetIcon className="h-4 w-4 mr-2" />
                사용 방법
              </Button>
              <Button
                variant={activeSection === "databases" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("databases")}
              >
                <DatabaseIcon className="h-4 w-4 mr-2" />
                데이터베이스 소개
              </Button>
              <Button
                variant={activeSection === "results-guide" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("results-guide")}
              >
                <FileSearchIcon className="h-4 w-4 mr-2" />
                검색 결과 안내
              </Button>
              <Button
                variant={activeSection === "additional-links" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("additional-links")}
              >
                <Link className="h-4 w-4 mr-2" />
                추가 데이터베이스
              </Button>
              <Button
                variant={activeSection === "faq" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("faq")}
              >
                <BookOpenIcon className="h-4 w-4 mr-2" />
                자주 묻는 질문
              </Button>
              <Button
                variant={activeSection === "license" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveSection("license")}
              >
                <ShieldCheckIcon className="h-4 w-4 mr-2" />
                라이선스
              </Button>
            </nav>
          </div>

          {/* 메인 콘텐츠 */}
          <div className="flex-1 p-6 overflow-y-auto dark:bg-gray-900 dark:text-gray-100">
            {activeSection === "overview" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-4">NIFS 학명 검증 도우미 - 데스크탑 버전</h3>
                  <div className="space-y-3 mb-4">
                    <p className="text-base text-gray-700 dark:text-gray-300">
                      세계적 생물 분류 DB인 WoRMS, LPSN, CoL와 연동하여
                      학명 유효성을 실시간 확인할 수 있는 통합검증 도구입니다.
                    </p>
                    <p className="text-base text-gray-700 dark:text-gray-300">
                      최신 분류 정보와 명명 규약에 따른 정확한 검증을 제공합니다.
                    </p>
                  </div>

                  <Alert className="mb-4 border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-700">
                    <InfoIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <AlertDescription className="text-sm dark:text-gray-300">
                      <strong>데스크탑 전용 기능:</strong> 학명 모니터링, 자동 재검증,
                      변경 이력 추적, 오프라인 캐시, 개별 학명 재시도
                    </AlertDescription>
                  </Alert>

                  <Alert className="mb-4">
                    <InfoIcon className="h-4 w-4" />
                    <AlertDescription className="text-sm dark:text-gray-300">
                      <strong>지원 기능:</strong> 단일/대량 학명 검증, 엑셀 파일 업로드, 검증 결과 다운로드,
                      실시간 진행 상황 표시, 분류학적 정보 제공
                    </AlertDescription>
                  </Alert>

                  <Alert className="mb-4">
                    <InfoIcon className="h-4 w-4" />
                    <AlertDescription className="text-sm dark:text-gray-300">
                      <strong>이용 제한:</strong> 사용자당 DB별 일일 1,000회 (최대 3,000회) 검색이 가능합니다.
                    </AlertDescription>
                  </Alert>

                  <div className="grid md:grid-cols-3 gap-4">
                    <Card>
                      <CardHeader className="p-6">
                        <CardTitle className="text-lg">직접 입력</CardTitle>
                      </CardHeader>
                      <CardContent className="p-6 pt-0">
                        <ul className="text-sm space-y-1">
                          <li>• 최대 30개 학명 동시 검증</li>
                          <li>• 쉼표 또는 줄바꿈으로 구분</li>
                          <li>• 즉시 결과 확인 가능</li>
                          <li>• 소량 검증에 적합</li>
                        </ul>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="p-6">
                        <CardTitle className="text-lg">파일 업로드</CardTitle>
                      </CardHeader>
                      <CardContent className="p-6 pt-0">
                        <ul className="text-sm space-y-1">
                          <li>• 최대 1,000개 학명 처리</li>
                          <li>• CSV, Excel 파일 지원</li>
                          <li>• 배치 처리로 안전한 검증</li>
                          <li>• 대량 검증에 적합</li>
                        </ul>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="p-6">
                        <CardTitle className="text-lg">국명 검색</CardTitle>
                      </CardHeader>
                      <CardContent className="p-6 pt-0">
                        <ul className="text-sm space-y-1">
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

            {activeSection === "desktop-features" && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold mb-4">데스크탑 전용 기능</h3>

                <Alert className="border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-700">
                  <CheckCircleIcon className="h-4 w-4 text-green-600 dark:text-green-400" />
                  <AlertDescription className="text-sm dark:text-gray-300">
                    <strong>데스크탑 버전만의 장점:</strong> 웹 버전보다 더 강력한 기능을 제공합니다.
                  </AlertDescription>
                </Alert>

                <div className="grid gap-4">
                  <Card className="border-l-4 border-l-blue-500">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <BellIcon className="h-5 w-5 text-blue-500" />
                        학명 모니터링 및 자동 재검증
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        관심 있는 학명을 모니터링 목록에 추가하여 주기적으로 자동 검증합니다.
                      </p>
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">주요 기능</h4>
                        <ul className="text-sm space-y-1 text-gray-700 dark:text-gray-300">
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            검증 결과에서 "모니터링 추가" 버튼으로 간편 등록
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            자동 재검증 주기 설정 (매일, 매주, 매월)
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            분류 체계 변경 시 알림
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            변경 이력 추적 및 비교
                          </li>
                        </ul>
                      </div>

                      <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700">
                        <InfoIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <AlertDescription className="text-sm dark:text-gray-300">
                          <strong>중요:</strong> 자동 재검증은 <strong>WoRMS 데이터베이스만</strong> 지원합니다.
                          CoL, LPSN, NIBR, MBRIS는 "모두 재검증" 버튼으로 수동 검증만 가능합니다.
                        </AlertDescription>
                      </Alert>
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">사용 방법</h4>
                        <ol className="text-sm space-y-1 list-decimal list-inside text-gray-700 dark:text-gray-300">
                          <li>학명 검증 후 결과 테이블에서 "+" 버튼 클릭</li>
                          <li>모니터링 설정 (재검증 주기, 메모 등) 입력</li>
                          <li>사이드바에서 "모니터링 대시보드" 클릭하여 목록 확인</li>
                          <li>변경사항이 감지되면 자동으로 알림 표시</li>
                        </ol>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-purple-500">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <RotateCcwIcon className="h-5 w-5 text-purple-500" />
                        개별 학명 재시도
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        검증 실패한 학명을 개별적으로 재시도할 수 있습니다.
                      </p>
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">주요 기능</h4>
                        <ul className="text-sm space-y-1 text-gray-700 dark:text-gray-300">
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            네트워크 오류 시 개별 재시도
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            전체 검증 재실행 없이 특정 학명만 재검증
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            결과 테이블에서 즉시 업데이트
                          </li>
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">사용 방법</h4>
                        <p className="text-sm text-gray-700 dark:text-gray-300">
                          검증 실패한 학명 옆의 "재시도" 버튼을 클릭하면 해당 학명만 다시 검증합니다.
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-orange-500">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <TrendingUpIcon className="h-5 w-5 text-orange-500" />
                        실시간 통계 표시줄
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        화면 하단에 검증 통계를 실시간으로 표시합니다.
                      </p>
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">표시 항목</h4>
                        <ul className="text-sm space-y-1 text-gray-700 dark:text-gray-300">
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            총 검증 개수
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            유효/무효 학명 개수
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            현재 선택된 데이터베이스
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                            검증 상태 (대기/검증 중)
                          </li>
                        </ul>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {activeSection === "databases" && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold mb-4">연동 데이터베이스 소개</h3>

                <Tabs defaultValue="worms" className="w-full">
                  <TabsList className="grid w-full grid-cols-5">
                    <TabsTrigger value="worms">WoRMS</TabsTrigger>
                    <TabsTrigger value="lpsn">LPSN</TabsTrigger>
                    <TabsTrigger value="col">CoL</TabsTrigger>
                    <TabsTrigger value="mbris">MBRIS</TabsTrigger>
                    <TabsTrigger value="nibr">NIBR</TabsTrigger>
                  </TabsList>

                  {databases.map((db) => (
                    <TabsContent key={db.id} value={db.id} className="mt-4">
                      <Card className="border-l-4 border-l-blue-500">
                        <CardHeader className="p-6">
                          <CardTitle className="flex items-center gap-2 text-lg">
                            <DatabaseIcon className="h-5 w-5" />
                            <span className="break-words">{db.name} - {db.fullName}</span>
                          </CardTitle>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{db.description}</p>
                        </CardHeader>
                        <CardContent className="space-y-4 p-6 pt-0">
                          <div>
                            <h4 className="font-semibold mb-2 text-base">적용 범위</h4>
                            <p className="text-sm text-gray-700 dark:text-gray-300">{db.coverage}</p>
                          </div>

                          {db.advantages && (
                            <div>
                              <h4 className="font-semibold mb-2 text-base">장점</h4>
                              <p className="text-sm text-green-700 dark:text-green-400">{db.advantages}</p>
                            </div>
                          )}

                          {db.recommended && (
                            <div>
                              <h4 className="font-semibold mb-2 text-base">권장 사용</h4>
                              <p className="text-sm text-gray-700 dark:text-gray-300">{db.recommended}</p>
                            </div>
                          )}

                          {db.caution && (
                            <Alert>
                              <AlertTriangleIcon className="h-4 w-4" />
                              <AlertDescription className="text-sm">
                                {db.caution}
                              </AlertDescription>
                            </Alert>
                          )}

                          <div>
                            <h4 className="font-semibold mb-2 text-base">주요 특징</h4>
                            <ul className="text-sm space-y-1">
                              {db.features.map((feature, index) => (
                                <li key={index} className="flex items-start gap-2">
                                  <CheckCircleIcon className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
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

            {/* 나머지 섹션들은 웹 버전과 동일하게 구현 */}
            {activeSection === "file-guide" && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold mb-4">사용 방법</h3>
                {/* 웹 버전의 file-guide 내용과 동일 */}
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  직접 입력, 파일 업로드, 결과 다운로드 방법은 웹 버전과 동일합니다.
                  데스크탑 버전에서는 추가로 모니터링 기능을 사용할 수 있습니다.
                </p>
              </div>
            )}

            {activeSection === "faq" && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold mb-4">자주 묻는 질문</h3>

                <div className="space-y-2">
                  {[
                    {
                      question: "데스크탑 버전과 웹 버전의 차이는?",
                      answer: "데스크탑 버전은 학명 모니터링, 자동 재검증, 변경 이력 추적, 개별 학명 재시도 등의 고급 기능을 제공합니다."
                    },
                    {
                      question: "모니터링 데이터는 어디에 저장되나요?",
                      answer: "로컬 컴퓨터에 안전하게 저장됩니다. 클라우드 동기화는 지원하지 않습니다."
                    },
                    {
                      question: "검증에 얼마나 시간이 걸리나요?",
                      answer: "직접 입력(30개): 1-2분, 파일 업로드(500개): 20-30분, 1000개: 40-60분. 네트워크 상태에 따라 달라질 수 있습니다."
                    },
                    {
                      question: "어떤 데이터베이스를 선택해야 하나요?",
                      answer: "해양생물은 WoRMS, 박테리아/고세균은 LPSN, 기타 생물은 CoL을 권장합니다."
                    },
                    {
                      question: "검증 중 오류가 발생하면?",
                      answer: "개별 학명 재시도 버튼을 사용하세요. 전체 검증을 다시 실행할 필요가 없습니다."
                    },
                    {
                      question: "개인 한도가 남았는데 검색이 안 되는 이유는?",
                      answer: "시스템 전체 한도(WoRMS/CoL 각 10,000회)가 먼저 소진되었을 수 있습니다. 이는 모든 사용자가 합쳐서 사용할 수 있는 양이며, 내일 0시(한국시간)에 다시 초기화됩니다."
                    },
                    {
                      question: "결과를 어떻게 저장하나요?",
                      answer: "검증 완료 후 '엑셀 다운로드' 버튼을 클릭하면 유효성, 명명자, 분류 체계 등이 포함된 Excel 파일을 받을 수 있습니다."
                    }
                  ].map((faq, index) => (
                    <Collapsible key={index}>
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" className="w-full justify-between p-3 h-auto text-left hover:bg-gray-50 dark:hover:bg-gray-800 border-b dark:border-gray-700">
                          <span className="font-medium text-sm text-left">{faq.question}</span>
                          <ChevronDownIcon className="h-4 w-4 flex-shrink-0 text-gray-400" />
                        </Button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="px-3 py-2 bg-gray-50 dark:bg-gray-800">
                        <p className="text-gray-700 dark:text-gray-300 text-sm">{faq.answer}</p>
                      </CollapsibleContent>
                    </Collapsible>
                  ))}
                </div>
              </div>
            )}

            {/* license, additional-links, results-guide 섹션은 웹 버전과 동일 */}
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