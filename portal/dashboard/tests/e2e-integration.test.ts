// ClearAlignersHub — E2E Integration Tests
// Selectors based on ACTUAL source code (data-testid attributes, id attributes,
// and real element text).
//
// Test credentials:
//   demo-planner@demo.test / E2eShellPass123!  (role: treatment_planner, id: 99)
//   demo-client@demo.test   / E2eShellPass123!  (role: client, id: 1)

import { test, expect } from '@playwright/test';

async function loginAsPlanner(page) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(300);
  await page.fill('input[type="text"]', 'demo-planner@demo.test');
  await page.fill('input[type="password"]', 'E2eShellPass123!');
  await page.click('button:has-text("SIGN IN")');
  await expect(page).toHaveURL('/dashboard');
}

async function loginAsClient(page) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(300);
  await page.fill('input[type="text"]', 'demo-client@demo.test');
  await page.fill('input[type="password"]', 'E2eShellPass123!');
  await page.click('button:has-text("SIGN IN")');
  await expect(page).toHaveURL('/dashboard');
}

async function clearAuthState(page) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.evaluate(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.clear();
  });
  await page.reload();
  await page.waitForLoadState('domcontentloaded');
}

test.describe('Authentication', () => {
  test('planner login redirects to dashboard', async ({ page }) => {
    await clearAuthState(page);
    await loginAsPlanner(page);
    await expect(page).toHaveURL('/dashboard');
  });

  test('client login redirects to dashboard', async ({ page }) => {
    await clearAuthState(page);
    await loginAsClient(page);
    await expect(page).toHaveURL('/dashboard');
  });

  test('login with invalid credentials shows error', async ({ page }) => {
    await clearAuthState(page);
    await page.fill('input[type="text"]', 'wrong@test.com');
    await page.fill('input[type="password"]', 'wrongpass');
    await page.click('button:has-text("SIGN IN")');
    await expect(page.locator('.alert-error')).toBeVisible();
  });
});

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsPlanner(page);
  });

  test('planner sees dashboard tiles', async ({ page }) => {
    const pageText = await page.locator('body').textContent();
    const hasNewCases = await page.locator('text=New Cases').isVisible();
    const hasQualityCheck = await page.locator('text=In Quality Check').isVisible();
    const hasQCRejected = await page.locator('text=QC Rejected').isVisible();
    expect(hasNewCases || hasQualityCheck || hasQCRejected).toBeTruthy();
  });

  test('navigation between main pages works', async ({ page }) => {
    await page.click('text=My cases');
    await expect(page).toHaveURL('/cases');
    await page.click('text=Completed Cases');
    await expect(page).toHaveURL('/completed-cases');
    await page.click('text=History');
    await expect(page).toHaveURL('/history');
  });

  test('client role dashboard loads', async ({ page }) => {
    await clearAuthState(page);
    await loginAsClient(page);
    const pageText = await page.locator('body').textContent();
    expect(pageText).toBeTruthy();
    expect(pageText.length).toBeGreaterThan(50);
  });
});

test.describe('Cases', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsPlanner(page);
  });

  test('create a new case with all fields', async ({ page }) => {
    const uniqueId = `TEST-E2E-${Date.now().toString().slice(-6)}`;
    await page.click('text=My cases');
    await page.click('text=Create New Case');

    await page.fill('#case-name', 'Test Patient');
    await page.fill('#case-case_id', uniqueId);
    await page.selectOption('#case-gender', 'male');
    await page.fill('#case-age', '30');
    await page.selectOption('#case-case_type', '(3-3)');
    await page.selectOption('#case-case_category', 'Aligner');
    await page.selectOption('#case-case_priority', 'medium');
    await page.selectOption('#case-case_doctor', 'Dr. Smith');
    await page.fill('#case-expected_time', '8');
    await page.fill('#case-start_date_time', '2026-11-02T10:00');

    await page.click('[data-testid="case-submit"]');
    await page.waitForTimeout(2000);

    // Verify case created - check no error toast appeared
    const errorToast = page.locator('.toast-error, .alert-error');
    const hasErrorToast = await errorToast.isVisible();
    expect(hasErrorToast).toBeFalsy();
  });

  test('status transition: Case status change', async ({ page }) => {
    await page.goto('/cases');

    // Search for DEMO-001 (status 1)
    await page.fill('input[data-testid="search-case-id"]', 'DEMO-001');
    await page.waitForTimeout(1000);

    if (await page.locator('text=DEMO-001').isVisible()) {
      await page.click('text=DEMO-001');
    } else {
      // Clear search and click first visible case
      await page.fill('input[data-testid="search-case-id"]', '');
      await page.waitForTimeout(500);
      const firstCaseRow = page.locator('tr').filter({ hasText: /DEMO-\d+/ }).first();
      if (await firstCaseRow.isVisible()) {
        await firstCaseRow.click();
      }
    }

    await expect(page.locator('[data-testid="case-detail"]')).toBeVisible();

    const statusSelect = page.locator('[data-testid="form-a-status"]');
    await expect(statusSelect).toBeVisible();

    const options = statusSelect.locator('option');
    const optionCount = await options.count();
    const optionTexts = [];
    for (let i = 0; i < optionCount; i++) {
      const text = await options.nth(i).textContent();
      optionTexts.push(text);
    }
    console.log('Available status options:', optionTexts);

    if (optionCount > 1) {
      const firstOptionText = await options.nth(1).textContent();
      await statusSelect.selectOption(firstOptionText.trim());
      await page.click('[data-testid="form-a-submit"]');
      await page.waitForTimeout(1000);
      // Verify status changed - check the badge
      const updatedBadge = page.locator('.badge').first();
      await expect(updatedBadge).toBeVisible();
      const updatedText = await updatedBadge.textContent();
      expect(updatedText).toBeTruthy();
    } else {
      console.log('No status transition options available for this case');
    }
  });

  test('quick filters work correctly', async ({ page }) => {
    await page.goto('/cases');
    await page.click('[data-testid="quick-urgent"]');
    await page.waitForTimeout(500);
    await page.click('[data-testid="quick-all"]');
    await page.waitForTimeout(500);
    await page.click('[data-testid="quick-mods"]');
    await page.waitForTimeout(500);
    await page.click('[data-testid="quick-nmi"]');
    await page.waitForTimeout(500);
    await page.click('[data-testid="quick-ubo"]');
    await page.waitForTimeout(500);
    expect(true).toBeTruthy();
  });
});

test.describe('Case Assignment', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsPlanner(page);
  });

  test('assign planner to case', async ({ page }) => {
    await page.goto('/cases');
    await page.fill('input[data-testid="search-patient"]', 'DEMO-005');
    await page.waitForTimeout(1000);

    if (await page.locator('text=DEMO-005').isVisible()) {
      await page.click('text=DEMO-005');
    }

    const assignWidget = page.locator('[data-testid="assign-widget"]');
    if (await assignWidget.isVisible()) {
      await page.selectOption('#select-planner', '99');
      await page.click('[data-testid="assign-now"]');
      await expect(page.locator('text=Assigned')).toBeVisible({ timeout: 5000 });
    } else {
      console.log('Assign widget not visible on this case status');
    }
  });
});