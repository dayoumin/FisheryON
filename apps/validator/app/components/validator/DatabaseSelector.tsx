import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { DATABASE_INFO } from "@/app/lib/ui-constants";

interface DatabaseSelectorProps {
  selectedDatabase: string;
  onDatabaseChange: (database: string) => void;
  isCompact?: boolean;
}

export default function DatabaseSelector({ selectedDatabase, onDatabaseChange, isCompact }: DatabaseSelectorProps) {
  const databases = DATABASE_INFO;

  // 컴팩트 모드 (헤더용)
  if (isCompact) {
    return (
      <div className="flex items-center gap-2">
        {databases.map(db => (
          <button
            key={db.id}
            onClick={() => onDatabaseChange(db.id)}
            aria-label={`${db.name} 데이터베이스 선택`}
            aria-pressed={selectedDatabase === db.id}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              selectedDatabase === db.id
                ? 'bg-blue-100 text-blue-700 border border-blue-300 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-700'
                : 'bg-gray-50 text-gray-700 border border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600'
            }`}
          >
            <span className="text-base" aria-hidden="true">{db.icon}</span>
            <span>{db.name}</span>
          </button>
        ))}
      </div>
    );
  }

  // 기존 카드 모드
  return (
    <Card className="mb-3 glass">
      <CardHeader className="text-center pb-3">
        <CardTitle className="text-lg">데이터베이스 선택</CardTitle>
      </CardHeader>
      <CardContent>
        <RadioGroup
          value={selectedDatabase}
          onValueChange={onDatabaseChange}
          className="flex flex-row gap-2 sm:gap-6 justify-center"
          aria-label="검증에 사용할 데이터베이스 선택"
        >
          {databases.map(db => (
            <div key={db.id} className="flex items-center space-x-1 sm:space-x-2">
              <RadioGroupItem value={db.id} id={db.id} className="h-4 w-4" />
              <div className="flex items-center gap-1 sm:gap-2">
                <span className="text-xl sm:text-2xl">{db.icon}</span>
                <div className="flex flex-col">
                  <Label htmlFor={db.id} className="text-xs sm:text-sm font-medium flex items-center gap-1">
                    <span className="hidden sm:inline">{db.name}</span>
                    <span className="sm:hidden">{db.shortName}</span>
                    <span className="text-xs text-sm opacity-60 hidden sm:inline">{db.subIcon}</span>
                  </Label>
                  <span className="text-[10px] sm:text-xs text-muted-foreground">
                    {db.description}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  );
}
