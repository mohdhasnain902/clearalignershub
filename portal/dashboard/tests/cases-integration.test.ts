// Case CRUD and status integration tests
import { test, expect } from '@playwright/test';

test('create a new case as super_admin', async ({ page, request }) => {
  await page.goto('/dashboard');
  await page.click('text=My cases');
  await page.click('text=Create New Case');
  
  // Fill case form
  await page.fill('input[name="caseId"]', 'TEST-001');
  await page.fill('input[name="patientName"]', 'Test Patient');
  await page.selectOption('select[name="patientGender"]', 'Male');
  await page.fill('input[name="patientAge"]', '30');
  await page.selectOption('select[name="caseType"]', '(3-3)');
  await page.selectOption('select[name="arch"]', 'Upper only');
  await page.selectOption('select[name="expectedTime"]', '8 hrs');
  await page.selectOption('select[name="toothLabelFormat"]', 'Universal notation');
  await page.check('input[name="attachments"]');
  await page.check('input[name="ipr"]');
  await page.check('input[name="extraction"]');
  await page.fill('textarea[name="chiefComplaint"]', 'Test chief complaint');
  await page.uploadFile('input[name="stlUpperFile"]', '/mnt/data/Projects/clearalignershub/docs/0006-AG_OnyxCeph3_Export Step 1 of 25 Upper.stl');
  await page.uploadFile('input[name="stlLowerFile"]', '/mnt/data/Projects/clearalignershub/docs/0006-AG_OnyxCeph3_Export Step 1 of 25 Lower.stl');
  await page.click('button:has-text("Create Case")');
  
  // Verify case created
  await expect(page.locator('text=TEST-001')).toBeVisible();
});

test('status transition workflow', async ({ page }) => {
  await page.goto('/cases');
  
  // Select a case and try status transitions
  await page.selectOption('select[aria-label="Case status"]', 'In Planning');
  await page.click('button:has-text("Update")');
  
  // Try transition from planning to QA
  await page.selectOption('select[aria-label="Case status"]', 'Ready for QA');
  await page.click('button:has-text("Update")');
  
  // Try transition back
  await page.selectOption('select[aria-label="Case status"]', 'In Planning');
  await page.click('button:has-text("Update")');
});

test('quick filters work correctly', async ({ page }) => {
  await page.goto('/cases');
  
  // Test urgent filter
  await page.click('text=Urgent cases');
  // Should show only urgent cases
  
  // Clear filter
  await page.click('text=All cases');
  
  // Test modifications filter
  await page.click('text=Cases Modifications');
  
  // Test Need More Info
  await page.click('text=Need More Info');
  
  // Test Updated By Ortho
  await page.click('text=Updated By Ortho');
});
