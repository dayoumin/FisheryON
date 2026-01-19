/**
 * 공공데이터포털에서 법률 데이터 CSV 직접 다운로드
 *
 * 멸종위기종 등 일부 법률 데이터는 공공데이터포털에서 CSV로 제공됨
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// 공공데이터포털 다운로드 URL
const DATA_SOURCES = {
  endangered: {
    name: '멸종위기 야생생물',
    description: '환경부 국립생물자원관 - 한국의 멸종위기종',
    // 공공데이터포털 파일 다운로드 URL
    url: 'https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000003071040&fileDetailSn=1',
    outputFile: 'endangered_species.csv',
    encoding: 'utf8' // 또는 'euc-kr'
  },
  cites: {
    name: 'CITES 종정보',
    description: '환경부 국립생물자원관 - CITES 종정보 (국외반출 관련)',
    url: 'https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000015069688&fileDetailSn=1',
    outputFile: 'cites_species.csv',
    encoding: 'utf8'
  }
};

const OUTPUT_DIR = path.join(__dirname, '..', '..', 'data', 'legal', 'csv');

/**
 * 파일 다운로드
 */
function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    console.log(`다운로드 시작: ${url.substring(0, 80)}...`);

    const file = fs.createWriteStream(outputPath);

    https.get(url, (response) => {
      // 리다이렉트 처리
      if (response.statusCode === 301 || response.statusCode === 302 || response.statusCode === 303) {
        const redirectUrl = response.headers.location;
        console.log(`   리다이렉트 감지...`);

        https.get(redirectUrl, (redirectResponse) => {
          redirectResponse.pipe(file);

          file.on('finish', () => {
            file.close();
            const stats = fs.statSync(outputPath);
            console.log(`   ✅ 다운로드 완료: ${(stats.size / 1024).toFixed(2)} KB`);
            resolve();
          });
        }).on('error', reject);
      } else {
        response.pipe(file);

        file.on('finish', () => {
          file.close();
          const stats = fs.statSync(outputPath);
          console.log(`   ✅ 다운로드 완료: ${(stats.size / 1024).toFixed(2)} KB`);
          resolve();
        });
      }
    }).on('error', (err) => {
      fs.unlink(outputPath, () => {}); // 실패 시 파일 삭제
      reject(err);
    });

    file.on('error', (err) => {
      fs.unlink(outputPath, () => {});
      reject(err);
    });
  });
}

/**
 * CSV 파일 미리보기
 */
function previewCSV(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').slice(0, 5); // 첫 5행

    console.log('\n   📊 CSV 미리보기:');
    console.log('   ' + '-'.repeat(60));
    lines.forEach((line, i) => {
      if (line.trim()) {
        console.log(`   ${i + 1}. ${line.substring(0, 80)}...`);
      }
    });
    console.log('   ' + '-'.repeat(60));
  } catch (error) {
    console.log(`   ⚠️  미리보기 실패: ${error.message}`);
  }
}

/**
 * 메인 함수
 */
async function downloadAllCSVs() {
  console.log('='.repeat(60));
  console.log('공공데이터포털 법률 데이터 다운로드');
  console.log('='.repeat(60));
  console.log('');

  // 출력 디렉토리 생성
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  console.log(`📂 출력 경로: ${OUTPUT_DIR}\n`);

  // 각 데이터 다운로드
  for (const [key, dataInfo] of Object.entries(DATA_SOURCES)) {
    console.log(`📄 ${dataInfo.name}`);
    console.log(`   ${dataInfo.description}`);

    const outputPath = path.join(OUTPUT_DIR, dataInfo.outputFile);

    try {
      await downloadFile(dataInfo.url, outputPath);

      // 미리보기
      previewCSV(outputPath);
      console.log('');
    } catch (error) {
      console.error(`   ❌ 다운로드 실패: ${error.message}`);
      console.log(`   수동 다운로드가 필요할 수 있습니다.`);
      console.log(`   URL: ${dataInfo.url}\n`);
    }
  }

  console.log('='.repeat(60));
  console.log('다운로드 완료');
  console.log('='.repeat(60));
  console.log('');
  console.log('📂 다운로드된 파일:');

  if (fs.existsSync(OUTPUT_DIR)) {
    const files = fs.readdirSync(OUTPUT_DIR);
    if (files.length === 0) {
      console.log('   ⚠️  다운로드된 파일이 없습니다.');
    } else {
      files.forEach(file => {
        const filePath = path.join(OUTPUT_DIR, file);
        const stats = fs.statSync(filePath);
        console.log(`   ✅ ${file} (${(stats.size / 1024).toFixed(2)} KB)`);
      });
    }
  }

  console.log('\n📋 다음 단계:');
  console.log('   1. CSV 파일 확인');
  console.log('   2. 인코딩 확인 (UTF-8 또는 EUC-KR)');
  console.log('   3. Supabase 업로드');
}

// 실행
if (require.main === module) {
  downloadAllCSVs().catch(console.error);
}

module.exports = { downloadAllCSVs };
