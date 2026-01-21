/**
 * Korea 필터 개선 검증 테스트
 *
 * OpenAlex에서 Korea 키워드 검색이 제대로 작동하는지 확인
 */

import { OpenAlexClient } from '../app/services/first-record/literature/clients/openalex';

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message: string, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function section(title: string) {
  console.log('\n' + '='.repeat(80));
  log(title, colors.bright + colors.cyan);
  console.log('='.repeat(80) + '\n');
}

function success(message: string) {
  log(`✓ ${message}`, colors.green);
}

function error(message: string) {
  log(`✗ ${message}`, colors.red);
}

function info(message: string) {
  log(`ℹ ${message}`, colors.blue);
}

/**
 * Korea 필터 동작 상세 검증
 */
async function testKoreaFilterDetailed() {
  section('Korea 키워드 필터 상세 검증');

  const client = new OpenAlexClient();
  const scientificName = 'Sebastes schlegelii'; // 조피볼락

  // Test 1: Korea 필터 OFF (전세계 검색)
  info('1. Korea 필터 OFF - 전세계 검색');
  const withoutKorea = await client.search(scientificName, {
    maxResults: 10,
    includeKoreaKeyword: false,
    yearFrom: 2015,
    yearTo: 2025,
  });

  info(`   결과: ${withoutKorea.length}개`);
  if (withoutKorea.length > 0) {
    info('   샘플 제목:');
    withoutKorea.slice(0, 3).forEach((item, idx) => {
      console.log(`   ${idx + 1}. ${item.title}`);
      console.log(`      저자: ${item.authors.slice(0, 2).join(', ')}`);
      console.log(`      연도: ${item.year}`);
    });
  }

  // Test 2: Korea 필터 ON (한국 관련만)
  info('\n2. Korea 필터 ON - 한국 관련 키워드 포함');
  const withKorea = await client.search(scientificName, {
    maxResults: 10,
    includeKoreaKeyword: true,
    yearFrom: 2015,
    yearTo: 2025,
  });

  info(`   결과: ${withKorea.length}개`);
  if (withKorea.length > 0) {
    info('   샘플 제목:');
    withKorea.slice(0, 3).forEach((item, idx) => {
      console.log(`   ${idx + 1}. ${item.title}`);
      console.log(`      저자: ${item.authors.slice(0, 2).join(', ')}`);
      console.log(`      연도: ${item.year}`);

      // 제목이나 초록에 Korea 관련 키워드가 있는지 확인
      const titleLower = item.title.toLowerCase();
      const abstractLower = item.abstract?.toLowerCase() || '';
      const hasKorea =
        titleLower.includes('korea') ||
        titleLower.includes('korean') ||
        abstractLower.includes('korea') ||
        abstractLower.includes('korean');

      if (hasKorea) {
        success(`      → Korea 키워드 발견!`);
      } else {
        info(`      → 키워드 미발견 (제목/초록에서)`);
      }
    });
  }

  // 비교 분석
  console.log('\n' + '-'.repeat(80));
  info('비교 결과:');
  info(`   전세계: ${withoutKorea.length}개`);
  info(`   한국 관련: ${withKorea.length}개`);

  const difference = withoutKorea.length - withKorea.length;
  if (withKorea.length < withoutKorea.length) {
    success(`   ✓ 필터 작동 확인: ${difference}개 제외됨`);
    info(`   필터링 비율: ${((difference / withoutKorea.length) * 100).toFixed(1)}%`);
  } else if (withKorea.length === withoutKorea.length) {
    error(`   ✗ 필터가 작동하지 않음 (결과 수 동일)`);
  } else {
    error(`   ✗ 비정상: Korea 필터 ON이 더 많은 결과 반환`);
  }

  // 제목/초록에 Korea 키워드 포함 비율 분석
  if (withKorea.length > 0) {
    const withKoreaKeyword = withKorea.filter(item => {
      const titleLower = item.title.toLowerCase();
      const abstractLower = item.abstract?.toLowerCase() || '';
      return (
        titleLower.includes('korea') ||
        titleLower.includes('korean') ||
        abstractLower.includes('korea') ||
        abstractLower.includes('korean')
      );
    });

    const keywordRate = (withKoreaKeyword.length / withKorea.length) * 100;
    info(`\n   Korea 키워드 포함 논문: ${withKoreaKeyword.length}/${withKorea.length}개 (${keywordRate.toFixed(1)}%)`);

    if (keywordRate > 80) {
      success(`   ✓ 높은 정확도: 대부분의 결과가 Korea 키워드 포함`);
    } else if (keywordRate > 50) {
      info(`   ⚠ 보통 정확도: 절반 이상이 Korea 키워드 포함`);
    } else {
      error(`   ✗ 낮은 정확도: Korea 키워드가 없는 결과가 많음`);
    }
  }
}

/**
 * 다양한 학명으로 필터 테스트
 */
async function testMultipleSpecies() {
  section('다양한 해양생물 학명으로 Korea 필터 테스트');

  const species = [
    { name: 'Scomber japonicus', common: '고등어' },
    { name: 'Thunnus obesus', common: '눈다랑어' },
    { name: 'Halichoeres tenuispinis', common: '용치놀래기' },
  ];

  const client = new OpenAlexClient();

  for (const sp of species) {
    info(`\n${sp.name} (${sp.common}):`);

    const [withKorea, withoutKorea] = await Promise.all([
      client.search(sp.name, { maxResults: 5, includeKoreaKeyword: true }),
      client.search(sp.name, { maxResults: 5, includeKoreaKeyword: false }),
    ]);

    info(`  Korea 필터 ON: ${withKorea.length}개`);
    info(`  Korea 필터 OFF: ${withoutKorea.length}개`);

    if (withKorea.length < withoutKorea.length) {
      success(`  ✓ 필터 정상 작동`);
    } else if (withKorea.length === withoutKorea.length) {
      error(`  ✗ 필터 미작동`);
    }
  }
}

async function main() {
  log('\n', colors.bright + colors.cyan);
  log('═══════════════════════════════════════════════════════════════════════════════');
  log('                      Korea 필터 개선 검증 테스트                              ');
  log('═══════════════════════════════════════════════════════════════════════════════');
  log('', colors.reset);

  try {
    await testKoreaFilterDetailed();
    await testMultipleSpecies();

    section('테스트 완료');
    success('Korea 키워드 필터 검증 완료!');
  } catch (err) {
    error(`테스트 실패: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

main();
