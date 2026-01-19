/**
 * 법령 별표 PDF 직접 다운로드
 *
 * 법령정보센터에서 PDF 파일을 직접 다운로드하여 지정된 폴더에 저장
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// 법령별 PDF 다운로드 정보
const LEGAL_PDFS = [
  {
    name: '국외반출승인대상 생물자원',
    lawName: '생물다양성 보전 및 이용에 관한 법률 시행규칙',
    bylpyoNumber: 1,
    // 법령 시퀀스 번호 (URL에서 확인 가능)
    admRulSeq: '2100000011761',
    outputFile: 'bylpyo1_export_restricted.pdf'
  },
  {
    name: '멸종위기 야생생물 I급',
    lawName: '야생생물 보호 및 관리에 관한 법률 시행규칙',
    bylpyoNumber: 1,
    admRulSeq: '2100000004987', // 예시 (실제 확인 필요)
    outputFile: 'bylpyo_endangered_1.pdf'
  },
  {
    name: '멸종위기 야생생물 II급',
    lawName: '야생생물 보호 및 관리에 관한 법률 시행규칙',
    bylpyoNumber: 2,
    admRulSeq: '2100000004987',
    outputFile: 'bylpyo_endangered_2.pdf'
  }
];

const OUTPUT_DIR = path.join(__dirname, '..', '..', 'data', 'legal', 'pdf');

/**
 * PDF URL 생성
 */
function getPDFUrl(admRulSeq, bylpyoNumber) {
  // 법령정보센터 PDF 다운로드 URL 패턴
  // 실제 URL은 법령 페이지에서 확인 필요
  return `https://www.law.go.kr/LSW/flDownload.do?flSeq=${admRulSeq}&flNm=[별표${bylpyoNumber}].pdf`;
}

/**
 * 파일 다운로드
 */
function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    console.log(`다운로드 시작: ${url}`);

    const file = fs.createWriteStream(outputPath);

    https.get(url, (response) => {
      // 리다이렉트 처리
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        console.log(`리다이렉트: ${redirectUrl}`);

        https.get(redirectUrl, (redirectResponse) => {
          redirectResponse.pipe(file);

          file.on('finish', () => {
            file.close();
            const stats = fs.statSync(outputPath);
            console.log(`✅ 다운로드 완료: ${outputPath}`);
            console.log(`   파일 크기: ${(stats.size / 1024).toFixed(2)} KB`);
            resolve();
          });
        }).on('error', reject);
      } else {
        response.pipe(file);

        file.on('finish', () => {
          file.close();
          const stats = fs.statSync(outputPath);
          console.log(`✅ 다운로드 완료: ${outputPath}`);
          console.log(`   파일 크기: ${(stats.size / 1024).toFixed(2)} KB`);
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
 * 메인 함수
 */
async function downloadAllPDFs() {
  console.log('='.repeat(60));
  console.log('법령 별표 PDF 자동 다운로드');
  console.log('='.repeat(60));
  console.log('');

  // 출력 디렉토리 생성
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  console.log(`출력 경로: ${OUTPUT_DIR}\n`);

  // 각 PDF 다운로드
  for (const pdfInfo of LEGAL_PDFS) {
    console.log(`📄 ${pdfInfo.name}`);
    console.log(`   법령: ${pdfInfo.lawName}`);
    console.log(`   별표: ${pdfInfo.bylpyoNumber}`);

    const url = getPDFUrl(pdfInfo.admRulSeq, pdfInfo.bylpyoNumber);
    const outputPath = path.join(OUTPUT_DIR, pdfInfo.outputFile);

    try {
      await downloadFile(url, outputPath);
      console.log('');
    } catch (error) {
      console.error(`❌ 다운로드 실패: ${error.message}`);
      console.log(`   URL: ${url}`);
      console.log(`   수동 다운로드가 필요할 수 있습니다.\n`);
    }
  }

  console.log('='.repeat(60));
  console.log('다운로드 완료');
  console.log('='.repeat(60));
  console.log('');
  console.log('📂 다운로드된 파일 확인:');

  const files = fs.readdirSync(OUTPUT_DIR);
  files.forEach(file => {
    const filePath = path.join(OUTPUT_DIR, file);
    const stats = fs.statSync(filePath);
    console.log(`   - ${file} (${(stats.size / 1024).toFixed(2)} KB)`);
  });
}

// 실행
if (require.main === module) {
  downloadAllPDFs().catch(console.error);
}

module.exports = { downloadAllPDFs };
