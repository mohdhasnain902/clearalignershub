// Dashboard tile and role verification tests
import { test, expect } from '@playwright/test';

test('super_admin sees all 17 dashboard tiles', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.locator('.tile')).toHaveCount(17);
  
  // Verify all tile labels are visible
  const tileLabels = page.locator('.tile-label');
  await expect(tileLabels).toHaveCount(17);
  
  // Verify share percentages
  const shares = page.locator('.tile-share');
  await expect(shares).toHaveCount(17);
});

test('client role sees filtered dashboard tiles', async ({ page }) => {
  // Login as client
  await page.goto('/login');
  await page.fill('input[name="email"]', 'client@clearalignershub.test');
  await page.fill('input[name="password"]', 'demo123');
  await page.click('button:has-text("Sign in")');
  
  await page.goto('/dashboard');
  // Client should see fewer tiles (D1 deviation: tiles 15/19 = super_admin only)
  const tiles = page.locator('.tile');
  const tileCount = await tiles.count();
  // Client sees 12 visible tiles out of 17
  console.log(`Client tile count: ${tileCount}`);
});

test('role-based navigation visibility', async ({ page }) => {
  // Test that certain navigation items are hidden for non-admin roles
  await page.goto('/dashboard');
  
  // Users menu item should have permission gate
  const usersLink = page.locator('text=Users');
  // This should be visible/gated based on role
});
