const puppeteer = require('puppeteer');

/**
 * Puppeteer를 사용한 LPSN 로그인 및 다운로드 링크 가져오기
 * @param {string} email - LPSN 계정 이메일
 * @param {string} password - LPSN 계정 비밀번호
 * @returns {Promise<{cookies: Array, downloadPageHtml: string}>} 쿠키와 다운로드 페이지 HTML
 */
async function loginWithPuppeteer(email, password) {
  console.log('Puppeteer 기반 로그인 시작...');

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage', // GitHub Actions에서 메모리 문제 방지
      '--disable-gpu'
    ]
  });

  try {
    const page = await browser.newPage();

    // User-Agent 설정
    await page.setUserAgent('NIFS-ScientificNameValidator/1.0 (https://github.com/dayoumin/species_checker; bot) Mozilla/5.0 compatible');

    // 타임아웃 설정
    page.setDefaultTimeout(60000); // 60초

    console.log('LPSN 로그인 페이지 접속 중...');
    await page.goto('https://lpsn.dsmz.de/login', {
      waitUntil: 'networkidle2'
    });

    // SSO 리다이렉트 대기
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('현재 URL:', page.url());

    // 이메일 입력 (여러 selector 시도)
    const emailInput = await page.waitForSelector('input[type="text"], input[type="email"], input[name="username"]', {
      timeout: 10000
    });

    if (!emailInput) {
      throw new Error('이메일 입력 필드를 찾을 수 없습니다.');
    }

    console.log('이메일 입력 중...');
    await emailInput.type(email, { delay: 100 });

    // 비밀번호 입력
    const passwordInput = await page.waitForSelector('input[type="password"]', {
      timeout: 10000
    });

    if (!passwordInput) {
      throw new Error('비밀번호 입력 필드를 찾을 수 없습니다.');
    }

    console.log('비밀번호 입력 중...');
    await passwordInput.type(password, { delay: 100 });

    // 로그인 버튼 클릭 (여러 방법 시도)
    console.log('로그인 버튼 찾는 중...');

    let loginSuccess = false;

    // 방법 1: submit 버튼
    const submitButton = await page.$('button[type="submit"], input[type="submit"]');
    if (submitButton) {
      console.log('로그인 버튼 클릭...');
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }),
        submitButton.click()
      ]);
      loginSuccess = true;
    } else {
      // 방법 2: Enter 키
      console.log('Enter 키로 로그인 시도...');
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }),
        passwordInput.press('Enter')
      ]);
      loginSuccess = true;
    }

    if (!loginSuccess) {
      throw new Error('로그인 버튼을 찾거나 클릭할 수 없습니다.');
    }

    // 로그인 성공 확인
    await new Promise(resolve => setTimeout(resolve, 3000));
    const currentUrl = page.url();
    console.log('로그인 후 URL:', currentUrl);

    // 로그인 실패 확인 (에러 메시지가 있는지)
    const errorElement = await page.$('.alert-error, .error, [class*="error"]');
    if (errorElement) {
      const errorText = await errorElement.evaluate(el => el.textContent);
      throw new Error(`로그인 실패: ${errorText}`);
    }

    // LPSN 메인 페이지로 돌아왔는지 확인
    if (!currentUrl.includes('lpsn.dsmz.de')) {
      throw new Error('로그인 후 LPSN으로 리다이렉트되지 않았습니다.');
    }

    console.log('✓ 로그인 성공!');

    // 다운로드 페이지로 이동 (로그인 세션 유지)
    console.log('다운로드 페이지 접속 중...');
    await new Promise(resolve => setTimeout(resolve, 2000)); // 2초 대기

    await page.goto('https://lpsn.dsmz.de/downloads', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    console.log('다운로드 페이지 접속 완료');

    // 페이지 HTML 가져오기
    const downloadPageHtml = await page.content();

    // 쿠키 추출
    const cookies = await page.cookies();
    console.log(`${cookies.length}개의 쿠키 추출됨`);

    return {
      cookies: cookies,
      downloadPageHtml: downloadPageHtml
    };

  } catch (error) {
    console.error('Puppeteer 로그인 실패:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
}

/**
 * Puppeteer 쿠키를 fetch-cookie 형식으로 변환
 * @param {Array} puppeteerCookies - Puppeteer에서 추출한 쿠키
 * @param {Object} cookieJar - tough-cookie CookieJar 인스턴스
 */
function convertPuppeteerCookiesToJar(puppeteerCookies, cookieJar) {
  const Cookie = require('tough-cookie').Cookie;

  puppeteerCookies.forEach(cookie => {
    const cookieString = `${cookie.name}=${cookie.value}; Domain=${cookie.domain}; Path=${cookie.path}`;
    const c = Cookie.parse(cookieString);

    if (c) {
      cookieJar.setCookieSync(c, `https://${cookie.domain}`);
    }
  });

  console.log(`${puppeteerCookies.length}개의 쿠키가 CookieJar에 추가됨`);
}

/**
 * Puppeteer 브라우저에서 파일 다운로드
 * @param {Object} page - Puppeteer 페이지 객체
 * @param {string} url - 다운로드할 파일 URL
 * @param {string} outputPath - 저장할 파일 경로
 */
async function downloadFileWithBrowser(page, url, outputPath) {
  const fs = require('fs');

  console.log(`Puppeteer로 파일 다운로드: ${url}`);

  // 브라우저에서 파일 다운로드 (fetch API 사용)
  const fileBuffer = await page.evaluate(async (downloadUrl) => {
    const response = await fetch(downloadUrl);
    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }
    const blob = await response.blob();
    const arrayBuffer = await blob.arrayBuffer();
    return Array.from(new Uint8Array(arrayBuffer));
  }, url);

  // 파일 저장
  fs.writeFileSync(outputPath, Buffer.from(fileBuffer));
  console.log(`✓ 다운로드 완료: ${outputPath}`);
}

/**
 * Puppeteer 브라우저로 전체 다운로드 프로세스 실행
 * @param {string} email - LPSN 계정 이메일
 * @param {string} password - LPSN 계정 비밀번호
 * @param {Array} downloadLinks - 다운로드할 파일 정보 배열
 * @param {string} downloadDir - 다운로드 디렉토리
 */
async function downloadFilesWithPuppeteer(email, password, downloadLinks, downloadDir) {
  console.log('Puppeteer 기반 전체 다운로드 시작...');

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ]
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent('NIFS-ScientificNameValidator/1.0 (https://github.com/dayoumin/species_checker; bot) Mozilla/5.0 compatible');
    page.setDefaultTimeout(60000);

    // 로그인
    console.log('LPSN 로그인 페이지 접속 중...');
    await page.goto('https://lpsn.dsmz.de/login', { waitUntil: 'networkidle2' });
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('현재 URL:', page.url());

    const emailInput = await page.waitForSelector('input[type="text"], input[type="email"], input[name="username"]', { timeout: 10000 });
    if (!emailInput) throw new Error('이메일 입력 필드를 찾을 수 없습니다.');

    console.log('이메일 입력 중...');
    await emailInput.type(email, { delay: 100 });

    const passwordInput = await page.waitForSelector('input[type="password"]', { timeout: 10000 });
    if (!passwordInput) throw new Error('비밀번호 입력 필드를 찾을 수 없습니다.');

    console.log('비밀번호 입력 중...');
    await passwordInput.type(password, { delay: 100 });

    console.log('로그인 버튼 찾는 중...');
    const submitButton = await page.$('button[type="submit"], input[type="submit"]');
    if (submitButton) {
      console.log('로그인 버튼 클릭...');
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }),
        submitButton.click()
      ]);
    } else {
      console.log('Enter 키로 로그인 시도...');
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }),
        passwordInput.press('Enter')
      ]);
    }

    await new Promise(resolve => setTimeout(resolve, 3000));
    const currentUrl = page.url();
    console.log('로그인 후 URL:', currentUrl);

    if (!currentUrl.includes('lpsn.dsmz.de')) {
      throw new Error('로그인 후 LPSN으로 리다이렉트되지 않았습니다.');
    }

    console.log('✓ 로그인 성공!');

    // 파일 다운로드
    const path = require('path');

    // 독일 시간 기준 날짜 (safe-crawler.js와 일관성 유지)
    const germanyTime = new Date(new Date().toLocaleString("en-US", {timeZone: "Europe/Berlin"}));
    const today = germanyTime.toISOString().split('T')[0];

    const downloadedFiles = []; // 실제 다운로드된 파일 정보

    for (const file of downloadLinks) {
      try {
        // 원본 파일명에서 기본 이름 추출 (확장자 제외)
        const ext = path.extname(file.filename);
        const baseName = path.basename(file.filename, ext);

        // 파일명에 날짜 추가 (원본 이름 보존)
        // 예: taxonomy.csv -> lpsn_taxonomy_2025-11-13.csv
        const nameWithDate = `lpsn_${baseName}_${today}${ext}`;
        const outputPath = path.join(downloadDir, nameWithDate);

        console.log(`파일명 변환: ${file.filename} -> ${nameWithDate}`);
        console.log(`다운로드 대기 중 (2초)...`);
        await new Promise(resolve => setTimeout(resolve, 2000));

        await downloadFileWithBrowser(page, file.url, outputPath);

        // 실제 저장된 파일 정보 기록
        downloadedFiles.push({
          ...file,
          actualFilename: nameWithDate, // 실제 저장된 파일명
          downloadedAt: new Date().toISOString()
        });
      } catch (error) {
        console.error(`파일 다운로드 실패 (${file.filename}):`, error.message);
        throw error;
      }
    }

    return downloadedFiles; // 실제 파일 정보 반환

  } catch (error) {
    console.error('Puppeteer 다운로드 실패:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
}

module.exports = {
  loginWithPuppeteer,
  convertPuppeteerCookiesToJar,
  downloadFilesWithPuppeteer
};