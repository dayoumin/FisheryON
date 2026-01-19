'use client';

import { useSettings, DATA_SOURCE_INFO, type KoreanNameDataSource } from '@/app/hooks/useSettings';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface SettingsPanelProps {
  theme?: 'light' | 'dark' | 'auto';
  onThemeChange?: (theme: 'light' | 'dark' | 'auto') => void;
}

export function SettingsPanel({ theme = 'auto', onThemeChange }: SettingsPanelProps) {
  const { koreanNameDataSource, setKoreanNameDataSource } = useSettings();

  const getThemeLabel = () => {
    switch (theme) {
      case 'light': return '라이트';
      case 'dark': return '다크';
      default: return '자동';
    }
  };

  const getThemeIcon = () => {
    switch (theme) {
      case 'light': return <Sun className="h-4 w-4" />;
      case 'dark': return <Moon className="h-4 w-4" />;
      default: return <span className="text-base">🌓</span>;
    }
  };

  return (
    <div className="space-y-4">
      {/* 테마 설정 */}
      {onThemeChange && (
        <Card>
          <CardHeader>
            <CardTitle>테마 설정</CardTitle>
            <CardDescription>
              화면 테마를 선택하세요
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <Label className="text-base">테마 모드</Label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    {getThemeIcon()}
                    <span>{getThemeLabel()}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onThemeChange('light')}>
                    <Sun className="mr-2 h-4 w-4" />
                    라이트
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onThemeChange('dark')}>
                    <Moon className="mr-2 h-4 w-4" />
                    다크
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onThemeChange('auto')}>
                    <span className="mr-2 text-base">🌓</span>
                    자동
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 국명 DB 설정 */}
      <Card>
        <CardHeader>
          <CardTitle>국명 DB</CardTitle>
          <CardDescription>
            국명 검색에 사용할 데이터베이스를 선택하세요
          </CardDescription>
        </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <RadioGroup
            value={koreanNameDataSource}
            onValueChange={(value) => setKoreanNameDataSource(value as KoreanNameDataSource)}
            className="space-y-3"
          >
            {(Object.keys(DATA_SOURCE_INFO) as KoreanNameDataSource[]).map((source) => {
              const info = DATA_SOURCE_INFO[source];
              return (
                <div key={source} className="flex items-start space-x-3 p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <RadioGroupItem value={source} id={`settings-${source}`} className="mt-1" />
                  <Label htmlFor={`settings-${source}`} className="flex-1 cursor-pointer">
                    <div className="font-medium">{info.fullName} ({info.name})</div>
                    <div className="text-sm text-gray-500 mt-1">
                      {info.description}
                    </div>
                  </Label>
                </div>
              );
            })}
          </RadioGroup>

          <div className="pt-2 border-t mt-4">
            <p className="text-xs text-gray-500">
              현재 선택: <span className="font-semibold">{DATA_SOURCE_INFO[koreanNameDataSource].fullName}</span>
            </p>
          </div>
        </div>
      </CardContent>
      </Card>
    </div>
  );
}
