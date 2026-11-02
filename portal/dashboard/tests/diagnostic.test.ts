// Diagnostic test - check what's actually on each page
import { test, expect } from '@playwright/test';

async function loginAsPlanner(page) {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');
  await page.fill('input[type="text"]', 'demo-planner@demo.test');
  await page.fill('input[type="password"]', 'E2eShellPass123!');
  await page.click('button:has-text("SIGN IN")');
  await expect(page).toHaveURL('/dashboard');
}

test.describe('Diagnostic', () => {
  test('check what dashboard shows for planner', async ({ page }) => {
    await loginAsPlanner(page);
    
    // Check page title
    console.log('Page title:', await page.title());
    
    // Check all visible text
    const bodyText = await page.locator('body').textContent();
    console.log('Body text (first 500 chars):', bodyText?.substring(0, 500));
    
    // Count tiles
    const tiles = page.locator('.tile');
    console.log('Tile count:', await tiles.count());
    
    // List all nav links
    const navLinks = page.locator('nav a, a[href]');
    const navCount = await navLinks.count();
    console.log('Nav link count:', navCount);
    for (let i = 0; i < Math.min(navCount, 20); i++) {
      const text = await navLinks.nth(i).textContent();
      const href = await navLinks.nth(i).getAttribute('href');
      console.log(`  Nav ${i}: "${text}" -> ${href}`);
    }
    
    // Take screenshot
    await page.screenshot({ path: '/tmp/dashboard-planner.png', fullPage: true });
    console.log('Screenshot saved to /tmp/dashboard-planner.png');
  });

  test('check cases page for planner', async ({ page }) => {
    await loginAsPlanner(page);
    await page.goto('/cases');
    await page.waitForLoadState('networkidle');
    
    const bodyText = await page.locator('body').textContent();
    console.log('Cases page body (first 1000 chars):', bodyText?.substring(0, 1000));
    
    // Count case rows
    const caseRows = page.locator('tr, [data-testid="case-row"], .case-row');
    console.log('Case row count:', await caseRows.count());
    
    // Check for DEMO-001
    const demo001 = page.locator('text=DEMO-001');
    console.log('DEMO-001 visible:', await demo001.isVisible());
    
    await page.screenshot({ path: '/tmp/cases-planner.png', fullPage: true });
    console.log('Screenshot saved to /tmp/cases-planner.png');
  });

  test('check case detail page', async ({ page }) => {
    await loginAsPlanner(page);
    await page.goto('/case-detail/DEMO-001');
    await page.waitForLoadState('networkidle');
    
    const bodyText = await page.locator('body').textContent();
    console.log('Case detail body (first 1000 chars):', bodyText?.substring(0, 1000));
    
    // Check status options
    const statusSelect = page.locator('[data-testid="form-a-status"]');
    console.log('Status select visible:', await statusSelect.isVisible());
    
    if (await statusSelect.isVisible()) {
      const options = page.locator('[data-testid="form-a-status"] option');
      const optCount = await options.count();
      console.log('Status option count:', optCount);
      for (let i = 0; i < optCount; i++) {
        const text = await options.nth(i).textContent();
        const val = await options.nth(i).getAttribute('value');
        console.log(`  Option ${i}: "${text}" (value="${val}")`);
      }
    }
    
    await page.screenshot({ path: '/tmp/case-detail-planner.png', fullPage: true });
    console.log('Screenshot saved to /tmp/case-detail-planner.png');
  });
});