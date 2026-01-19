/**
 * 법령정보센터 별표 PDF 다운로드 (직접 URL 방식)
 *
 * 목적: 별표 PDF 파일을 직접 다운로드
 * 실행: node scripts/legal/downloadBylpyoPDF.js
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

// 설정
const CONFIG = {
  LAW_NAME: '생물다양성 보전 및 이용에 관한 법률 시행규칙',
  LAW_URL: 'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000011761',
  BYLPYO_NUMBER: 1,
  OUTPUT_DIR: 'data/legal/pdf',
  HEADLESS: false,
  SLOW_MO: 100,
  WAIT_TIME: 5000  // PDF 다운로드 대기 시간
};

/**
 * 별표 PDF 다운로드
 */
async function downloadBylpyoPDF() {
  console.log('='.repeat(60));
  console.log('법령 별표 PDF 다운로드');
  console.log('='.repeat(60));
  console.log(`법령: ${CONFIG.LAW_NAME}`);
  console.log(`별표: ${CONFIG.BYLPYO_NUMBER}`);
  console.log('');

  const browser = await puppeteer.launch({
    headless: CONFIG.HEADLESS,
    slowMo: CONFIG.SLOW_MO
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  // 다운로드 경로 설정
  const downloadPath = path.resolve(__dirname, '..', '..', CONFIG.OUTPUT_DIR);
  fs.mkdirSync(downloadPath, { recursive: true });

  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloadPath
  });

  try {
    // Step 1: 법령 페이지 접속
    console.log('1️⃣  법령 페이지 접속 중...');
    await page.goto(CONFIG.LAW_URL, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });
    console.log('✅ 페이지 로딩 완료\n');

    // HTML 저장 (디버깅)
    await savePageHTML(page, 'law_main_page.html');

    // Step 2: 별표·서식 탭 찾기 및 클릭
    console.log('2️⃣  별표·서식 탭 찾기...');

    // 여러 방법으로 별표·서식 탭 시도
    const tabSelectors = [
      'a[href*="tabMenuId=tab05"]',  // tab05가 별표·서식일 가능성
      'a:contains("별표")',
      'a:contains("서식")',
      '.tab-menu a:nth-child(5)',
      '#tabMenuId05',
      'li:has-text("별표·서식")'
    ];

    let tabFound = false;
    for (const selector of tabSelectors) {
      try {
        // 텍스트로 찾기
        const tabs = await page.$$('a');
        for (const tab of tabs) {
          const text = await page.evaluate(el => el.textContent, tab);
          if (text.includes('별표') || text.includes('서식')) {
            console.log(`   찾은 탭: "${text.trim()}"`);
            await tab.click();
            tabFound = true;
            break;
          }
        }
        if (tabFound) break;
      } catch (e) {
        // 계속 시도
      }
    }

    if (!tabFound) {
      console.log('   ⚠️  별표·서식 탭을 자동으로 찾지 못했습니다.');
      console.log('   수동으로 클릭해주세요 (30초 대기)...');
      await new Promise(resolve => setTimeout(resolve, 30000));
    } else {
      await new Promise(resolve => setTimeout(resolve, 3000));
    }

    console.log('✅ 별표·서식 탭 활성화\n');

    // HTML 저장 (디버깅)
    await savePageHTML(page, 'bylpyo_tab.html');

    // Step 3: 별표 1 찾기
    console.log('3️⃣  별표 1 찾기...');

    const bylpyoInfo = await page.evaluate((bylpyoNum) => {
      // 모든 요소에서 "별표 1" 텍스트 찾기
      const allElements = document.querySelectorAll('*');
      const bylpyoElements = [];

      for (const el of allElements) {
        const text = el.textContent;
        if (
          text.includes(`별표 ${bylpyoNum}`) ||
          text.includes(`별표${bylpyoNum}`) ||
          text.includes(`[별표 ${bylpyoNum}]`) ||
          text.includes(`[별표${bylpyoNum}]`)
        ) {
          bylpyoElements.push({
            tag: el.tagName,
            text: text.substring(0, 100),
            className: el.className
          });
        }
      }

      return bylpyoElements;
    }, CONFIG.BYLPYO_NUMBER);

    console.log(`   찾은 별표 관련 요소: ${bylpyoInfo.length}개`);
    bylpyoInfo.forEach((info, i) => {
      console.log(`   ${i + 1}. <${info.tag}> ${info.text.trim().substring(0, 50)}...`);
    });
    console.log('');

    // Step 4: PDF 다운로드 버튼 찾기
    console.log('4️⃣  PDF 다운로드 버튼 찾기...');

    const pdfButtons = await page.evaluate(() => {
      const buttons = [];

      // 이미지 버튼 찾기
      const imgs = document.querySelectorAll('img[src*="pdf"], img[alt*="PDF"], img[title*="PDF"]');
      imgs.forEach(img => {
        buttons.push({
          type: 'img',
          src: img.src,
          alt: img.alt,
          title: img.title
        });
      });

      // 링크 찾기
      const links = document.querySelectorAll('a[href*="pdf"], a[href*="PDF"]');
      links.forEach(link => {
        buttons.push({
          type: 'link',
          href: link.href,
          text: link.textContent.trim()
        });
      });

      return buttons;
    });

    console.log(`   찾은 PDF 관련 요소: ${pdfButtons.length}개`);
    pdfButtons.forEach((btn, i) => {
      if (btn.type === 'img') {
        console.log(`   ${i + 1}. [IMG] ${btn.alt || btn.title || btn.src}`);
      } else {
        console.log(`   ${i + 1}. [LINK] ${btn.text} (${btn.href})`);
      }
    });
    console.log('');

    // Step 5: 수동으로 PDF 다운로드 안내
    console.log('5️⃣  PDF 다운로드 안내');
    console.log('   브라우저가 열려있는 상태에서:');
    console.log('   1. 별표·서식 탭 클릭');
    console.log('   2. "별표 1" 찾기');
    console.log('   3. PDF 아이콘 클릭');
    console.log('   4. 다운로드 완료 대기 (자동 저장됨)');
    console.log('');
    console.log(`   다운로드 경로: ${downloadPath}`);
    console.log('');
    console.log('   ⏳ 60초 대기 중...');
    console.log('   (PDF를 다운로드하고 파일명을 bylpyo1.pdf로 변경해주세요)');
    console.log('');

    await new Promise(resolve => setTimeout(resolve, 60000));

    // Step 6: 다운로드 확인
    console.log('6️⃣  다운로드 파일 확인...');

    const files = fs.readdirSync(downloadPath);
    const pdfFiles = files.filter(f => f.endsWith('.pdf'));

    if (pdfFiles.length > 0) {
      console.log(`✅ PDF 파일 발견: ${pdfFiles.length}개`);
      pdfFiles.forEach(file => {
        const filePath = path.join(downloadPath, file);
        const stats = fs.statSync(filePath);
        console.log(`   - ${file} (${(stats.size / 1024).toFixed(2)} KB)`);
      });
    } else {
      console.log('   ⚠️  PDF 파일이 아직 다운로드되지 않았습니다.');
      console.log('   수동으로 다운로드해주세요.');
    }

  } catch (error) {
    console.error('\n❌ 에러 발생:', error.message);
    console.error(error.stack);
  } finally {
    console.log('\n' + '='.repeat(60));
    console.log('브라우저를 닫으려면 아무 키나 누르세요...');
    console.log('(또는 10초 후 자동 종료)');
    console.log('='.repeat(60));

    await new Promise(resolve => setTimeout(resolve, 10000));
    await browser.close();
  }
}

/**
 * 페이지 HTML 저장 (디버깅용)
 */
async function savePageHTML(page, filename) {
  const debugDir = path.join(__dirname, '..', '..', 'debug');
  fs.mkdirSync(debugDir, { recursive: true });

  const html = await page.content();
  const filePath = path.join(debugDir, filename);
  fs.writeFileSync(filePath, html, 'utf8');

  console.log(`   (디버그 HTML 저장: debug/${filename})`);
}

// 실행
if (require.main === module) {
  downloadBylpyoPDF().catch(console.error);
}

module.exports = { downloadBylpyoPDF };
