'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FileSearch, Construction } from 'lucide-react';

export default function LiteraturePage() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileSearch className="h-6 w-6" />
          문헌정보
        </h1>
        <p className="text-muted-foreground">
          논문, 문헌 검색 및 분석
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Construction className="h-5 w-5" />
            개발 중
          </CardTitle>
          <CardDescription>
            이 기능은 현재 개발 중입니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            문헌 검색 및 분석 기능을 제공할 예정입니다.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>• BHL, Semantic Scholar 통합 검색</li>
            <li>• J-STAGE, ScienceON 국내외 논문</li>
            <li>• PDF 업로드 및 LLM 분석</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
