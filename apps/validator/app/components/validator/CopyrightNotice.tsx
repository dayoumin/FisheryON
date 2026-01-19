import React from 'react';
import { Info } from "lucide-react";

export default function CopyrightNotice() {
  return (
    <div className="mt-8 mb-0 flex items-center justify-center gap-2">
      <Info className="w-3 h-3 text-muted-foreground flex-shrink-0" />
      <p className="text-xs text-muted-foreground">
        데이터 출처: WoRMS, LPSN, CoL, 국립생물자원관
      </p>
    </div>
  );
}