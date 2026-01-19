"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ExternalLink, MoreHorizontal } from "lucide-react"

interface AdditionalLinksDropdownProps {
  scientificName: string;
}

// 추가 데이터베이스 링크 생성 함수들
const generateAdditionalLinks = (scientificName: string) => {
  const encodedName = encodeURIComponent(scientificName);
  
  return {
    // 1. 종합정보
    'Wikipedia (English)': `https://en.wikipedia.org/wiki/${encodedName}`,
    'Wikipedia (한국어)': `https://ko.wikipedia.org/wiki/${encodedName}`,
    'Encyclopedia of Life': `https://eol.org/search?q=${encodedName}`,
    
    // 2. 유전정보 & 생물다양성 데이터
    'NCBI GenBank': `https://www.ncbi.nlm.nih.gov/nuccore/?term=${encodedName}`,
    'GBIF': `https://www.gbif.org/species/search?q=${encodedName}`,
    
    // 3. 전문 데이터베이스
    'FishBase': `https://www.fishbase.se/search.php?lang=English&searchtype=species&search=${encodedName}`,
    'AlgaeBase': `https://www.algaebase.org/search/?species=${encodedName}`,
    'PlantNet': `https://identify.plantnet.org/species-search?q=${encodedName}`,
    'Tree of Life': `http://tolweb.org/tree/ToLSearch.html?taxa=${encodedName}`,
    
    // 4. 한국 생물자원 (국명 확인)
    '🇰🇷 국가생물종목록': `https://species.nibr.go.kr/home/mainHome.do?cont_link=002&subMenu=002001&contCd=002001003001&sch_keyword=${encodedName}`,
    '🇰🇷 해양생물종목록': `https://www.mbris.kr/pub/marine/natilist/nationalist.do`
  };
};

export default function AdditionalLinksDropdown({ scientificName }: AdditionalLinksDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const additionalLinks = generateAdditionalLinks(scientificName);

  const handleLinkClick = (_database: string, url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    setIsOpen(false);
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="h-6 w-6 p-0 text-gray-500 hover:text-gray-700"
          title="추가 데이터베이스에서 검색"
        >
          <MoreHorizontal className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {Object.entries(additionalLinks).map(([database, url]) => (
          <DropdownMenuItem
            key={database}
            onClick={() => handleLinkClick(database, url)}
            className="cursor-pointer flex items-center gap-2"
          >
            <ExternalLink className="h-3 w-3" />
            <span className="text-sm">{database}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
} 