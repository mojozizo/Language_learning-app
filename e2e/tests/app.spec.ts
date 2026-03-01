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

test.describe('Page Load', () => {
  test('shows upload area on initial load', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#upload-area')).toBeVisible();
    await expect(page.locator('#upload-area label')).toContainText('Click to open a PDF');
  });

  test('toolbar buttons are present', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#btn-prev')).toBeVisible();
    await expect(page.locator('#btn-next')).toBeVisible();
    await expect(page.locator('#btn-vocab')).toBeVisible();
    await expect(page.locator('#scale')).toBeVisible();
  });

  test('side panel is initially closed', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#side-panel')).not.toHaveClass(/open/);
  });

  test('tooltip is initially hidden', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#tooltip')).toBeHidden();
  });
});

test.describe('PDF Upload', () => {
  test('uploading a PDF shows the canvas and page number', async ({ page }) => {
    await page.goto('/');
    await page.locator('#pdf-input').setInputFiles({
      name: 'test.pdf', mimeType: 'application/pdf', buffer: MINIMAL_PDF,
    });
    await expect(page.locator('#canvas-wrap')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#canvas-wrap canvas')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#page-num')).toContainText('1 / 1');
    await expect(page.locator('#pdf-name')).toContainText('test.pdf');
    await expect(page.locator('#upload-area')).toBeHidden();
  });

  test('zoom control changes scale', async ({ page }) => {
    await page.goto('/');
    await page.locator('#pdf-input').setInputFiles({
      name: 'test.pdf', mimeType: 'application/pdf', buffer: MINIMAL_PDF,
    });
    await expect(page.locator('#canvas-wrap canvas')).toBeVisible({ timeout: 5000 });
    const initialWidth = await page.locator('#canvas-wrap canvas').evaluate(el => el.width);
    await page.selectOption('#scale', '2.0');
    await page.waitForTimeout(500);
    const newWidth = await page.locator('#canvas-wrap canvas').evaluate(el => el.width);
    expect(newWidth).toBeGreaterThan(initialWidth);
  });
});

test.describe('Vocabulary Panel', () => {
  test('clicking My Vocabulary opens side panel', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-vocab');
    await expect(page.locator('#side-panel')).toHaveClass(/open/);
    await expect(page.locator('#panel-title')).toContainText('My Vocabulary');
    await expect(page.locator('#tab-vocab')).toHaveClass(/active/);
  });

  test('empty vocabulary shows message', async ({ page }) => {
    const listResp = await page.request.get('/api/v1/vocab');
    for (const item of await listResp.json()) {
      await page.request.delete(`/api/v1/vocab/${item.id}`);
    }
    await page.goto('/');
    await page.click('#btn-vocab');
    await expect(page.locator('#panel-body')).toContainText('No saved words yet', { timeout: 3000 });
  });

  test('close button closes panel', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-vocab');
    await expect(page.locator('#side-panel')).toHaveClass(/open/);
    await page.click('#panel-close');
    await expect(page.locator('#side-panel')).not.toHaveClass(/open/);
  });

  test('tab switching works', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-vocab');
    await expect(page.locator('#tab-vocab')).toHaveClass(/active/);
    await page.click('#tab-grammar');
    await expect(page.locator('#tab-grammar')).toHaveClass(/active/);
    await expect(page.locator('#tab-vocab')).not.toHaveClass(/active/);
  });
});

test.describe('API Integration', () => {
  test('vocab CRUD via UI flow', async ({ page }) => {
    await page.goto('/');
    const saveResp = await page.request.post('/api/v1/vocab', {
      data: { word: 'TestWort', definition: 'test word', page_number: 1, pdf_name: 'test.pdf' },
    });
    expect(saveResp.ok()).toBeTruthy();
    const { id } = await saveResp.json();
    await page.click('#btn-vocab');
    await expect(page.locator('.vocab-card .vc-word').first()).toBeVisible({ timeout: 3000 });
    await expect(page.locator('#panel-body')).toContainText('TestWort', { timeout: 3000 });
    const delResp = await page.request.delete(`/api/v1/vocab/${id}`);
    expect(delResp.ok()).toBeTruthy();
  });

  test('lookup API returns data', async ({ page }) => {
    const resp = await page.request.get('/api/v1/lookup/Haus');
    expect(resp.ok()).toBeTruthy();
    const data = await resp.json();
    expect(data.word).toBe('Haus');
    expect(data).toHaveProperty('definitions');
    expect(data).toHaveProperty('language');
  });
});
