import { test, expect } from '@playwright/test';

const MINIMAL_PDF = Buffer.from(
  '%PDF-1.0\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
  '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
  '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n' +
  '4 0 obj<</Length 44>>stream\nBT /F1 24 Tf 100 700 Td (Haus Buch Schule) Tj ET\nendstream\nendobj\n' +
  '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n' +
  'xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n' +
  '0000000266 00000 n \n0000000360 00000 n \n' +
  'trailer<</Size 6/Root 1 0 R>>\nstartxref\n429\n%%EOF'
);

test.describe('Page Load & Theme', () => {
  test('shows upload dropzone on initial load', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('label[for="pdf-input"]')).toBeVisible();
    await expect(page.locator('label[for="pdf-input"]')).toContainText('Open a German PDF');
  });

  test('toolbar buttons and theme toggle work', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#btn-prev')).toBeVisible();
    await expect(page.locator('#btn-next')).toBeVisible();
    await expect(page.locator('#page-jump-input')).toBeVisible();
    await expect(page.locator('#btn-vocab')).toBeVisible();
    await expect(page.locator('#btn-flashcards')).toBeVisible();
    await expect(page.locator('#scale')).toBeVisible();

    const wasDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    await page.click('#btn-theme');
    const isDarkNow = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    expect(isDarkNow).toBe(!wasDark);
  });

  test('side panel and tooltip are initially closed', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#side-panel')).toHaveCount(0);
    await expect(page.locator('#tooltip')).toHaveCount(0);
  });
});

test.describe('PDF Upload & Continuous Reader', () => {
  test('uploading a PDF renders the page canvas and metadata', async ({ page }) => {
    await page.goto('/');
    await page.locator('#pdf-input').setInputFiles({
      name: 'test.pdf', mimeType: 'application/pdf', buffer: MINIMAL_PDF,
    });
    await expect(page.locator('[data-page-number="1"] canvas')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#page-num')).toContainText('1 / 1');
    await expect(page.locator('#pdf-name')).toContainText('test.pdf');
  });

  test('zoom control changes canvas dimensions', async ({ page }) => {
    await page.goto('/');
    await page.locator('#pdf-input').setInputFiles({
      name: 'test.pdf', mimeType: 'application/pdf', buffer: MINIMAL_PDF,
    });
    await expect(page.locator('[data-page-number="1"] canvas')).toBeVisible({ timeout: 5000 });
    const initialWidth = await page.locator('[data-page-number="1"] canvas').evaluate((el: HTMLCanvasElement) => el.width);
    await page.selectOption('#scale', '2.0');
    await page.waitForTimeout(500);
    const newWidth = await page.locator('[data-page-number="1"] canvas').evaluate((el: HTMLCanvasElement) => el.width);
    expect(newWidth).toBeGreaterThan(initialWidth);
  });
});

test.describe('Vocabulary Panel & Flashcards', () => {
  test('clicking My Vocabulary opens side panel with search and export', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-vocab');
    await expect(page.locator('#side-panel')).toBeVisible();
    await expect(page.locator('#panel-title')).toContainText('My Vocabulary');
    await expect(page.locator('#tab-vocab')).toHaveClass(/active/);
    await expect(page.locator('#vocab-search')).toBeVisible();
    await expect(page.locator('#btn-export-vocab')).toBeVisible();
  });

  test('close and tab switching work', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-vocab');
    await page.click('#tab-grammar');
    await expect(page.locator('#tab-grammar')).toHaveClass(/active/);
    await page.click('#panel-close');
    await expect(page.locator('#side-panel')).toHaveCount(0);
  });

  test('flashcard modal opens cleanly', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-flashcards');
    await expect(page.locator('#flashcard-modal')).toBeVisible();
    await expect(page.locator('#flashcard-modal')).toContainText('Flashcard Review');
  });
});

test.describe('API Integration', () => {
  test('health and lookup endpoints work', async ({ page }) => {
    const healthResp = await page.request.get('/api/v1/health');
    expect(healthResp.ok()).toBeTruthy();
    const health = await healthResp.json();
    expect(health.status).toBe('ok');

    const resp = await page.request.get('/api/v1/lookup/Haus');
    expect(resp.ok()).toBeTruthy();
    const data = await resp.json();
    expect(data.word).toBe('Haus');
    expect(data).toHaveProperty('definitions');
    expect(data).toHaveProperty('language');
  });
});
