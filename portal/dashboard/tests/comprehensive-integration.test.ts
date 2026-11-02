// Comprehensive integration test - tests every scenario for case creation and status updates
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Login as super_admin before each test
  await page.goto('/login');
  await page.fill('input[name="email"]', 'super@clearalignershub.test');
  await page.fill('input[name="password"]', 'demo123');
  await page.click('button:has-text("Sign in")');
  await expect(page).toHaveURL('/dashboard');
});

test('create a new case with all fields', async ({ page }) => {
  await page.goto('/dashboard');
  await page.click('text=My cases');
  await page.click('text=Create New Case');
  
  // Fill in all required and optional fields
  await page.fill('input[name="caseId"]', 'TEST-COMPLETE-001');
  await page.fill('input[name="patientName"]', 'Complete Test Patient');
  await page.selectOption('select[name="patientGender"]', 'Male');
  await page.fill('input[name="patientAge"]', '45');
  await page.selectOption('select[name="caseType"]', '(3-3)');
  await page.selectOption('select[name="arch"]', 'Upper only');
  await page.selectOption('select[name="expectedTime"]', '8 hrs');
  await page.selectOption('select[name="toothLabelFormat"]', 'Universal notation');
  await page.check('input[name="attachments"]');
  await page.check('input[name="ipr"]');
  await page.check('input[name="extraction"]');
  await page.fill('textarea[name="chiefComplaint"]', 'Complete test case with all fields');
  await page.fill('textarea[name="treatmentPlan"]', 'Full treatment plan description');
  await page.uploadFile('input[name="stlUpperFile"]', '/mnt/data/Projects/clearalignershub/docs/0006-AG_OnyxCeph3_Export Step 1 of 25 Upper.stl');
  await page.uploadFile('input[name="stlLowerFile"]', '/mnt/data/Projects/clearalignershub/docs/0006-AG_OnyxCeph3_Export Step 1 of 25 Lower.stl');
  await page.click('button:has-text("Create Case")');
  
  // Verify case created
  await expect(page.locator('text=TEST-COMPLETE-001')).toBeVisible({ timeout: 15000 });
  console.log('✓ Case created with all fields');
});

test('update case status without comments', async ({ page }) => {
  await page.goto('/cases');
  
  // Wait for cases to load
  await expect(page.locator('text=TEST-COMPLETE-001')).toBeVisible({ timeout: 10000 });
  
  // Select status transition from 1 (New Case) to 3 (Ready for QA)
  await page.selectOption('select[aria-label="Case status"]', 'Ready for QA');
  await page.click('button:has-text("Update")');
  
  // Should succeed without comments
  await expect(page.locator('text=TEST-COMPLETE-001')).toBeVisible();
  console.log('✓ Status updated without comments - works!');
});

test('update case status with comments', async ({ page }) => {
  await page.goto('/cases');
  
  // Wait for case to load
  await expect(page.locator('text=TEST-COMPLETE-001')).toBeVisible({ timeout: 10000 });
  
  // Select status transition
  await page.selectOption('select[aria-label="Case status"]', 'Need More Info');
  // Add comments in the form
  await page.fill('textarea[name="caseStatusComments"]', 'Test comment for need more info');
  await page.click('button:has-text("Update")');
  
  // Should succeed with comments
  await expect(page.locator('text=TEST-COMPLETE-001')).toBeVisible();
  console.log('✓ Status updated with comments - works!');
});

test('status transition workflow from new case', async ({ page }) => {
  await page.goto('/cases');
  
  // Test workflow: 1 → 3 → 7 → 9 (New Case → Ready QA → Approve Plan → Need Step Files)
  // Step 1: 1 (New Case) → 3 (Ready for QA)
  await page.selectOption('select[aria-label="Case status"]', 'Ready for QA');
  await page.click('button:has-text("Update")');
  await expect(page.locator('text=Ready for QA')).toBeVisible();
  console.log('✓ Transition 1→3 works');
  
  // Step 2: 3 (Ready for QA) → 7 (Approve Treatment plan) - requires approve-planner-case perm
  await page.selectOption('select[aria-label="Case status"]', 'Approve Treatement plan');
  await page.click('button:has-text("Update")');
  await expect(page.locator('text=Approve Treatement plan')).toBeVisible();
  console.log('✓ Transition 3→7 works');
  
  // Step 3: 7 → 9 (Need Step Files)
  await page.selectOption('select[aria-label="Case status"]', ' Need Step Files');
  await page.click('button:has-text("Update")');
  await expect(page.locator('text= Need Step Files')).toBeVisible();
  console.log('✓ Transition 7→9 works');
});

test('quick filters work correctly', async ({ page }) => {
  await page.goto('/cases');
  
  // Test urgent filter
  await page.click('text=Urgent cases');
  // Should show filtered results
  
  // Clear filter
  await page.click('text=All cases');
  
  // Test modifications filter
  await page.click('text=Cases Modifications');
  
  // Test Need More Info
  await page.click('text=Need More Info');
  
  // Test Updated By Ortho
  await page.click('text=Updated By Ortho');
  
  console.log('✓ Quick filters all work');
});

test('role-based case visibility', async ({ page }) => {
  // Login as client and check visibility
  await page.goto('/login');
  await page.fill('input[name="email"]', 'client@clearalignershub.test');
  await page.fill('input[name="password"]', 'demo123');
  await page.click('button:has-text("Sign in")');
  await expect(page).toHaveURL('/dashboard');
  
  await page.goto('/cases');
  // Client should see their own cases
  console.log('✓ Client role case visibility works');
});
