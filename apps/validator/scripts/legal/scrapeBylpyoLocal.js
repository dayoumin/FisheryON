/**
 * 법령정보센터 별표 스크래핑 (로컬 테스트용)
 *
 * 목적: 국외반출승인대상 생물자원 데이터를 법령정보센터에서 수집
 * 실행: node scripts/legal/scrapeBylpyoLocal.js
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

// 설정
const CONFIG = {
  LAW_KEYWORD: '생물다양성 보전 및 이용에 관한 법률 시행규칙',
  BYLPYO_NUMBER: 1,
  OUTPUT_DIR: 'data/legal/current',
  SEARCH_URL: 'https://www.law.go.kr/lsBylSc.do?menuId=9&subMenuId=55&tabMenuId=261',
  HEADLESS: false, // 디버깅 시 false로 브라우저 표시
  SLOW_MO: 100     // 디버깅 시 동작 속도 조절 (밀리초)
};

/**
 * 별표 데이터 스크래핑
 */
async function scrapeBylpyo() {
  console.log('='.repeat(60));
  console.log('법령 별표 스크래핑 시작');
  console.log('='.repeat(60));
  console.log(`법령: ${CONFIG.LAW_KEYWORD}`);
  console.log(`별표: ${CONFIG.BYLPYO_NUMBER}`);
  console.log('');

  const browser = await puppeteer.launch({
    headless: CONFIG.HEADLESS,
    slowMo: CONFIG.SLOW_MO
  });

  const page = await browser.newPage();

  // 화면 크기 설정
  await page.setViewport({ width: 1920, height: 1080 });

  try {
    // Step 1: 별표·서식 검색 페이지 접속
    console.log('1️⃣  별표·서식 검색 페이지 접속 중...');
    await page.goto(CONFIG.SEARCH_URL, { waitUntil: 'networkidle2' });
    console.log('✅ 페이지 로딩 완료\n');

    // HTML 구조 확인용 (디버깅)
    await savePageHTML(page, 'search_page.html');

    // Step 2: 검색어 입력
    console.log('2️⃣  검색어 입력 중...');

    // 검색어 입력 필드 찾기 (여러 선택자 시도)
    const searchInputSelectors = [
      'input[name="query"]',
      '#query',
      'input[type="text"]',
      '.search-input'
    ];

    let foundSelector = null;
    for (const selector of searchInputSelectors) {
      try {
        const element = await page.$(selector);
        if (element) {
          foundSelector = selector;
          console.log(`   찾은 검색 필드: ${selector}`);
          break;
        }
      } catch (e) {
        // 계속 시도
      }
    }

    if (!foundSelector) {
      console.error('❌ 검색 입력 필드를 찾을 수 없습니다.');
      console.log('   페이지 HTML을 확인하세요: debug/search_page.html');
      return;
    }

    await page.type(foundSelector, CONFIG.LAW_KEYWORD);
    console.log(`✅ 검색어 입력: ${CONFIG.LAW_KEYWORD}\n`);

    // Step 3: 검색 실행
    console.log('3️⃣  검색 실행 중...');
    await page.keyboard.press('Enter');

    // 검색 결과 로딩 대기
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 10000 })
      .catch(() => {
        console.log('   (네비게이션 타임아웃 - AJAX 검색일 가능성)');
      });

    await new Promise(resolve => setTimeout(resolve, 2000)); // 추가 대기
    console.log('✅ 검색 결과 로딩 완료\n');

    // HTML 구조 확인용
    await savePageHTML(page, 'search_result.html');

    // Step 4: 별표 링크 찾기
    console.log('4️⃣  별표 링크 찾기...');

    const bylpyoInfo = await page.evaluate((bylpyoNum) => {
      // 모든 링크 검색
      const links = Array.from(document.querySelectorAll('a'));

      // "별표 1" 또는 "별표1"이 포함된 링크 찾기
      const bylpyoLink = links.find(link => {
        const text = link.textContent.trim();
        return (
          text.includes(`별표 ${bylpyoNum}`) ||
          text.includes(`별표${bylpyoNum}`) ||
          text.includes(`[별표${bylpyoNum}]`) ||
          text.includes(`[별표 ${bylpyoNum}]`)
        );
      });

      if (bylpyoLink) {
        return {
          text: bylpyoLink.textContent.trim(),
          href: bylpyoLink.href
        };
      }

      return null;
    }, CONFIG.BYLPYO_NUMBER);

    if (!bylpyoInfo) {
      console.error(`❌ 별표 ${CONFIG.BYLPYO_NUMBER}을(를) 찾을 수 없습니다.`);
      console.log('   검색 결과 HTML을 확인하세요: debug/search_result.html');

      // 찾은 모든 링크 출력 (디버깅)
      const allLinks = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a')).map(a => ({
          text: a.textContent.trim(),
          href: a.href
        }));
      });
      console.log('\n   찾은 링크 목록:');
      allLinks.forEach((link, i) => {
        if (link.text && link.text.length < 100) {
          console.log(`   ${i + 1}. ${link.text}`);
        }
      });

      return;
    }

    console.log(`✅ 별표 발견: ${bylpyoInfo.text}`);
    console.log(`   URL: ${bylpyoInfo.href}\n`);

    // Step 5: 별표 상세 페이지 접속
    console.log('5️⃣  별표 상세 페이지 접속 중...');
    await page.goto(bylpyoInfo.href, { waitUntil: 'networkidle2' });
    console.log('✅ 별표 페이지 로딩 완료\n');

    // HTML 구조 확인용
    await savePageHTML(page, 'bylpyo_detail.html');

    // Step 6: 테이블 데이터 추출
    console.log('6️⃣  테이블 데이터 추출 중...');

    const tableData = await page.evaluate(() => {
      // 테이블 찾기 (여러 선택자 시도)
      const tableSelectors = ['table', '.tbl', '.data-table'];
      let table = null;

      for (const selector of tableSelectors) {
        table = document.querySelector(selector);
        if (table) break;
      }

      if (!table) {
        return { error: '테이블을 찾을 수 없습니다.' };
      }

      // 테이블 행 추출
      const rows = Array.from(table.querySelectorAll('tr'));

      if (rows.length === 0) {
        return { error: '테이블에 행이 없습니다.' };
      }

      const tableData = rows.map(row => {
        const cells = Array.from(row.querySelectorAll('td, th'));
        return cells.map(cell => {
          // HTML 태그 제거, 공백 정리
          return cell.textContent
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/\n+/g, ' ');
        });
      });

      return { data: tableData };
    });

    if (tableData.error) {
      console.error(`❌ ${tableData.error}`);
      console.log('   별표 페이지 HTML을 확인하세요: debug/bylpyo_detail.html');
      return;
    }

    const rows = tableData.data;
    console.log(`✅ 추출 완료: ${rows.length}행\n`);

    // 데이터 미리보기
    console.log('📊 데이터 미리보기 (첫 5행):');
    console.log('-'.repeat(60));
    rows.slice(0, 5).forEach((row, i) => {
      console.log(`${i + 1}. ${row.join(' | ')}`);
    });
    console.log('-'.repeat(60));
    console.log('');

    // Step 7: CSV 저장
    console.log('7️⃣  CSV 파일 저장 중...');

    const csvContent = rows.map(row => {
      // CSV 이스케이프 처리
      return row.map(cell => {
        // 쉼표, 따옴표, 줄바꿈이 있으면 따옴표로 감싸기
        if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
          return `"${cell.replace(/"/g, '""')}"`;
        }
        return cell;
      }).join(',');
    }).join('\n');

    // 출력 디렉토리 생성
    const outputDir = path.join(__dirname, '..', '..', CONFIG.OUTPUT_DIR);
    fs.mkdirSync(outputDir, { recursive: true });

    const outputFile = path.join(outputDir, `bylpyo${CONFIG.BYLPYO_NUMBER}.csv`);
    fs.writeFileSync(outputFile, csvContent, 'utf8');

    console.log(`✅ CSV 저장 완료: ${outputFile}`);
    console.log(`   파일 크기: ${(fs.statSync(outputFile).size / 1024).toFixed(2)} KB\n`);

    // Step 8: 데이터 구조 분석
    console.log('8️⃣  데이터 구조 분석...');
    analyzeCSVStructure(rows);

  } catch (error) {
    console.error('\n❌ 에러 발생:', error.message);
    console.error(error.stack);
  } finally {
    await browser.close();
    console.log('\n' + '='.repeat(60));
    console.log('스크래핑 완료');
    console.log('='.repeat(60));
  }
}

/**
 * 페이지 HTML을 파일로 저장 (디버깅용)
 */
async function savePageHTML(page, filename) {
  const debugDir = path.join(__dirname, '..', '..', 'debug');
  fs.mkdirSync(debugDir, { recursive: true });

  const html = await page.content();
  const filePath = path.join(debugDir, filename);
  fs.writeFileSync(filePath, html, 'utf8');

  console.log(`   (디버그 HTML 저장: debug/${filename})`);
}

/**
 * CSV 데이터 구조 분석
 */
function analyzeCSVStructure(rows) {
  if (rows.length === 0) {
    console.log('   ⚠️  데이터 없음');
    return;
  }

  // 헤더 분석
  const header = rows[0];
  console.log(`   컬럼 수: ${header.length}`);
  console.log(`   헤더: ${header.join(' | ')}`);

  // 데이터 행 분석
  const dataRows = rows.slice(1);
  console.log(`   데이터 행 수: ${dataRows.length}`);

  if (dataRows.length > 0) {
    // 각 컬럼의 샘플 데이터
    console.log('\n   컬럼별 샘플 데이터:');
    header.forEach((col, i) => {
      const sampleValues = dataRows
        .slice(0, 3)
        .map(row => row[i])
        .filter(v => v && v.trim());

      console.log(`   - ${col}: ${sampleValues.join(', ')}`);
    });
  }

  // Supabase 업로드 준비 확인
  console.log('\n   ✅ Supabase 업로드 준비 상태:');
  console.log(`   - CSV 형식: 준비 완료`);
  console.log(`   - UTF-8 인코딩: 준비 완료`);
  console.log(`   - 헤더 포함: ${header.length > 0 ? '예' : '아니오'}`);
}

// 실행
if (require.main === module) {
  scrapeBylpyo().catch(console.error);
}

module.exports = { scrapeBylpyo };
