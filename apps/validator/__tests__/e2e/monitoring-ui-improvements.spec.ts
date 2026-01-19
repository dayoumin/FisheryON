/**
 * E2E Test: 모니터링 UI 개선 사항 검증
 *
 * 테스트 시나리오:
 * 1. 도움말 툴팁 표시 확인
 * 2. 카운터 표시 확인 (X/10종)
 * 3. 검증 주기 제한 로직 확인
 * 4. 10종 도달 시 버튼 비활성화 확인
 */

import { test, expect, Page } from '@playwright/test';

// 데스크탑 앱 URL (Tauri dev 서버)
const DESKTOP_URL = 'http://localhost:3000';

test.describe('모니터링 UI 개선 테스트', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    await page.goto(`${DESKTOP_URL}/desktop/monitoring`);
    await page.waitForLoadState('networkidle');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. 제목 옆 도움말 아이콘과 툴팁 확인', async () => {
    // 제목 확인
    const title = await page.locator('h1.desktop-page-header');
    await expect(title).toHaveText('모니터링 & 검증 이력');

    // 도움말 아이콘 확인
    const helpIcon = await page.locator('svg').filter({ hasText: /help|circle/ }).first();
    await expect(helpIcon).toBeVisible();

    // 호버 시 툴팁 표시 확인
    await helpIcon.hover();
    await page.waitForTimeout(300); // 호버 애니메이션 대기

    const tooltip = await page.locator('text=최대 10종까지 등록 가능');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('등록 순서에 따라 검증 주기가 제한');
    await expect(tooltip).toContainText('1번째=매일, 2번째=2일마다');
  });

  test('2. 우측 상단 카운터 표시 확인', async () => {
    // "X / 10종" 형식의 카운터 확인
    const counter = await page.locator('text=/\\d+ \\/ 10종/');
    await expect(counter).toBeVisible();

    // 숫자 추출 및 범위 확인 (0-10)
    const counterText = await counter.textContent();
    const match = counterText?.match(/(\d+) \/ 10종/);
    expect(match).toBeTruthy();

    const currentCount = parseInt(match![1]);
    expect(currentCount).toBeGreaterThanOrEqual(0);
    expect(currentCount).toBeLessThanOrEqual(10);
  });

  test('3. FreeTierLimitBanner 제거 확인', async () => {
    // 기존의 긴 안내 배너가 없는지 확인
    const oldBanner = await page.locator('text=무료 버전: 1/10종 사용 중');
    await expect(oldBanner).not.toBeVisible();

    const oldDetails = await page.locator('summary:has-text("점진적 제한 정책 보기")');
    await expect(oldDetails).not.toBeVisible();
  });

  test('4. 통계 표시 간결화 확인', async () => {
    // "전체: X개" 제거 확인
    const totalStat = await page.locator('text=/전체: \\d+개/');
    await expect(totalStat).not.toBeVisible();

    // "활성: X개" 표시 확인
    const activeStat = await page.locator('text=/활성: \\d+개/');
    await expect(activeStat).toBeVisible();

    // "변경 감지: X개" 표시 확인
    const changesStat = await page.locator('text=/변경 감지: \\d+개/');
    await expect(changesStat).toBeVisible();
  });
});

test.describe('모니터링 추가 다이얼로그 테스트', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    // 검증 결과 페이지로 이동 (모니터링 추가 버튼이 있는 곳)
    await page.goto(`${DESKTOP_URL}/desktop/validate`);
    await page.waitForLoadState('networkidle');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('5. 검증 주기 제한 로직 확인', async () => {
    // 먼저 학명을 검증하여 결과를 얻어야 함
    const scientificNameInput = await page.locator('input[placeholder*="학명"]').first();
    await scientificNameInput.fill('Danio rerio');

    const validateButton = await page.locator('button:has-text("검증")').first();
    await validateButton.click();

    // 검증 완료 대기
    await page.waitForTimeout(2000);

    // "모니터링 추가" 버튼 클릭
    const addButton = await page.locator('button:has-text("모니터링 추가")');
    await addButton.click();

    // 다이얼로그 표시 대기
    const dialog = await page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    // 검증 주기 드롭다운 확인
    const intervalSelect = await page.locator('label:has-text("검증 주기")').locator('..').locator('button');
    await intervalSelect.click();

    // 현재 등록된 학명 수에 따라 옵션 확인
    // 1번째 학명이면 "매일" 선택 가능
    const dailyOption = await page.locator('[role="option"]:has-text("매일")');
    const dailyDisabled = await dailyOption.getAttribute('aria-disabled');

    if (dailyDisabled === 'true') {
      // 비활성화된 경우 "(X번째는 불가)" 텍스트 확인
      await expect(dailyOption).toContainText('번째는 불가');
    }

    // "매주" 옵션 확인
    const weeklyOption = await page.locator('[role="option"]:has-text("매주")');
    await expect(weeklyOption).toBeVisible();

    // "매월" 옵션은 항상 선택 가능
    const monthlyOption = await page.locator('[role="option"]:has-text("매월")');
    await expect(monthlyOption).toBeVisible();
    const monthlyDisabled = await monthlyOption.getAttribute('aria-disabled');
    expect(monthlyDisabled).not.toBe('true');

    // 다이얼로그 닫기
    const cancelButton = await page.locator('button:has-text("취소")');
    await cancelButton.click();
  });

  test('6. DB 선택 및 자동 검증 안내 확인', async () => {
    // 모니터링 추가 다이얼로그 열기
    const addButton = await page.locator('button:has-text("모니터링 추가")');
    await addButton.click();

    const dialog = await page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    // DB 선택 드롭다운 확인
    const dbLabel = await page.locator('label:has-text("검증 데이터베이스")');
    await expect(dbLabel).toBeVisible();

    // WoRMS 선택 시 자동 검증 안내
    const dbSelect = await dbLabel.locator('..').locator('button');
    await dbSelect.click();

    const wormsOption = await page.locator('[role="option"]:has-text("WoRMS")');
    await wormsOption.click();

    // 자동 검증 안내 확인
    const autoCheckNotice = await page.locator('text=WORMS → 자동 검증');
    await expect(autoCheckNotice).toBeVisible();

    // LPSN 선택 시 수동 검증 안내
    await dbSelect.click();
    const lpsnOption = await page.locator('[role="option"]:has-text("LPSN")');
    await lpsnOption.click();

    const manualCheckNotice = await page.locator('text=LPSN → 수동 검증만 가능');
    await expect(manualCheckNotice).toBeVisible();

    // 다이얼로그 닫기
    const cancelButton = await page.locator('button:has-text("취소")');
    await cancelButton.click();
  });

  test('7. 메모 필드 간결화 확인', async () => {
    // 모니터링 추가 다이얼로그 열기
    const addButton = await page.locator('button:has-text("모니터링 추가")');
    await addButton.click();

    const dialog = await page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    // 메모 필드 확인
    const memoTextarea = await page.locator('textarea[placeholder*="논문 작성 중"]');
    await expect(memoTextarea).toBeVisible();

    // placeholder가 간결한지 확인 (기존: "예: 논문 작성 중, 신종 후보, 재분류 확인 필요 등")
    const placeholder = await memoTextarea.getAttribute('placeholder');
    expect(placeholder).not.toContain('신종 후보');
    expect(placeholder).toContain('논문 작성 중');

    // rows 확인 (2로 줄었는지)
    const rows = await memoTextarea.getAttribute('rows');
    expect(rows).toBe('2');

    // 다이얼로그 닫기
    const cancelButton = await page.locator('button:has-text("취소")');
    await cancelButton.click();
  });
});

test.describe('10종 제한 테스트 (시뮬레이션)', () => {
  test.skip('8. 10종 도달 시 버튼 비활성화 (수동 테스트 필요)', async () => {
    // 이 테스트는 실제로 10종을 등록해야 하므로 skip
    // 수동 테스트 시나리오:
    // 1. 9종 등록 상태에서 "모니터링 추가" 버튼 활성 확인
    // 2. 10종 등록
    // 3. "모니터링 추가" 버튼이 비활성화되고 툴팁 "최대 10종까지만 등록할 수 있습니다" 표시 확인
  });
});
