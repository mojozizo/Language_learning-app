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

const ZOOM_LEVELS = ['0.75', '1.0', '1.5', '2.0'];

async function uploadPdf(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.locator('#pdf-input').setInputFiles({
    name: 'test.pdf', mimeType: 'application/pdf', buffer: MINIMAL_PDF,
  });
  await expect(page.locator('[data-page-number="1"] canvas')).toBeVisible({ timeout: 5000 });
  await page.waitForSelector('.textLayer span', { timeout: 5000 });
}

test.describe('Text Selection Accuracy', () => {
  for (const zoom of ZOOM_LEVELS) {
    test(`double-click selects a complete word at ${zoom} zoom`, async ({ page }) => {
      await uploadPdf(page);
      await page.selectOption('#scale', zoom);
      await page.waitForSelector('.textLayer span', { timeout: 5000 });
      await page.waitForTimeout(300);
      const spans = page.locator('.textLayer span');
      const count = await spans.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        const text = await spans.nth(i).textContent();
        if (text && text.trim().length > 0) { await spans.nth(i).dblclick(); break; }
      }
      await expect(page.locator('#tooltip')).toBeVisible({ timeout: 3000 });
      const word = await page.locator('#tt-word').textContent();
      expect(word).toBeTruthy();
      expect(['Haus', 'Buch', 'Schule', 'Haus Buch Schule']).toContain(word);
    });
  }

  test('click-drag selects a phrase accurately', async ({ page }) => {
    await uploadPdf(page);
    await page.waitForTimeout(300);
    const spans = page.locator('.textLayer span');
    const count = await spans.count();
    let firstSpan = null, lastSpan = null;
    for (let i = 0; i < count; i++) {
      const text = await spans.nth(i).textContent();
      if (text && text.trim().length > 0) {
        if (!firstSpan) firstSpan = spans.nth(i);
        lastSpan = spans.nth(i);
      }
    }
    if (firstSpan && lastSpan) {
      const firstBox = await firstSpan.boundingBox();
      const lastBox = await lastSpan.boundingBox();
      if (firstBox && lastBox) {
        await page.mouse.move(firstBox.x + 2, firstBox.y + firstBox.height / 2);
        await page.mouse.down();
        await page.mouse.move(lastBox.x + lastBox.width - 2, lastBox.y + lastBox.height / 2, { steps: 10 });
        await page.mouse.up();
        await expect(page.locator('#tooltip')).toBeVisible({ timeout: 3000 });
        const word = await page.locator('#tt-word').textContent();
        expect(word).toBeTruthy();
        expect(word!.length).toBeGreaterThan(2);
      }
    }
  });

  test('custom highlight appears on word selection', async ({ page }) => {
    await uploadPdf(page);
    const spans = page.locator('.textLayer span');
    const count = await spans.count();
    for (let i = 0; i < count; i++) {
      const text = await spans.nth(i).textContent();
      if (text && text.trim().length > 0) { await spans.nth(i).dblclick(); break; }
    }
    await expect(page.locator('.word-highlight').first()).toBeVisible({ timeout: 3000 });
  });

  test('text layer spans cover the rendered text area', async ({ page }) => {
    await uploadPdf(page);
    const canvasBox = await page.locator('[data-page-number="1"] canvas').boundingBox();
    const textLayerBox = await page.locator('.textLayer').boundingBox();
    expect(canvasBox).toBeTruthy();
    expect(textLayerBox).toBeTruthy();
    if (canvasBox && textLayerBox) {
      expect(textLayerBox.x).toBeLessThanOrEqual(canvasBox.x + 5);
      expect(textLayerBox.y).toBeLessThanOrEqual(canvasBox.y + 5);
    }
  });
});
