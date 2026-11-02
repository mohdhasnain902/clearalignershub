// Auth and login integration tests
import { test, expect } from '@playwright/test';

test('login with valid credentials', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="email"]', 'super@clearalignershub.test');
  await page.fill('input[name="password"]', 'demo123');
  await page.click('button:has-text("Sign in")');
  await expect(page).toHaveURL('/dashboard');
  await expect(page.locator('.notification-badge')).toBeVisible();
});

test('dashboard loads with super_admin role', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.locator('text:All cases')).toBeVisible();
  await expect(page.locator('.tile')).toHaveCount(17);
});

test('navigation between main pages', async ({ page }) => {
  await page.goto('/dashboard');
  
  // Navigate to cases
  await page.click('text=My cases');
  await expect(page).toHaveURL('/cases');
  
  // Navigate to completed cases
  await page.click('text=Completed Cases');
  await expect(page).toHaveURL('/completed-cases');
  
  // Navigate to history
  await page.click('text=History');
  await expect(page).toHaveURL('/history');
  
  // Navigate to approvals
  await page.click('text=Approvals');
  await expect(page).toHaveURL('/approvals');
});
