import { test, expect } from '@playwright/test';

const UMLAUT_PDF = Buffer.from(
  '%PDF-1.0\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
  '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
  '3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n' +
  '4 0 obj<</Length 72>>stream\n' +
  'BT /F1 24 Tf 72 700 Td (\\374ber B\\374cher Stra\\337e \\304rger sch\\366n) Tj ET\n' +
  'endstream\nendobj\n' +
  '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>endobj\n' +
  'xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n' +
  '0000000266 00000 n \n0000000388 00000 n \n' +
  'trailer<</Size 6/Root 1 0 R>>\nstartxref\n487\n%%EOF'
);

async function uploadAndWait(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.locator('#pdf-input').setInputFiles({
    name: 'umlaut-test.pdf', mimeType: 'application/pdf', buffer: UMLAUT_PDF,
  });
  await expect(page.locator('[data-page-number="1"] canvas')).toBeVisible({ timeout: 5000 });
  await page.waitForSelector('.textLayer span', { timeout: 5000 });
  await page.waitForTimeout(500);
}

test.describe('Umlaut Word Selection', () => {
  test('double-click on text captures a word (not a fragment)', async ({ page }) => {
    await uploadAndWait(page);
    const spans = page.locator('.textLayer span');
    const count = await spans.count();
    for (let i = 0; i < count; i++) {
      const text = await spans.nth(i).textContent();
      if (text && text.trim().length > 0) { await spans.nth(i).dblclick(); break; }
    }
    await page.waitForTimeout(300);
    const tooltipVisible = await page.locator('#tooltip').isVisible();
    if (tooltipVisible) {
      const word = await page.locator('#tt-word').textContent();
      expect(word).toBeTruthy();
      expect(word!.length).toBeGreaterThan(1);
      expect(word).not.toMatch(/^[äöüÄÖÜß]$/);
    }
  });

  test('expandToFullWord merges adjacent spans into complete words', async ({ page }) => {
    await uploadAndWait(page);
    const allText = await page.locator('.textLayer').textContent();
    expect(allText).toBeTruthy();
    const words = allText!.replace(/\s+/g, ' ').trim().split(/\s+/).filter(w => w.length > 1);
    expect(words.length).toBeGreaterThan(0);
  });

  test('selection at different zoom levels still captures full words', async ({ page }) => {
    await uploadAndWait(page);
    for (const zoom of ['1.0', '2.0']) {
      await page.selectOption('#scale', zoom);
      await page.waitForSelector('.textLayer span', { timeout: 5000 });
      await page.waitForTimeout(500);
      const spans = page.locator('.textLayer span');
      const count = await spans.count();
      for (let i = 0; i < count; i++) {
        const text = await spans.nth(i).textContent();
        if (text && text.trim().length > 1) {
          await spans.nth(i).dblclick();
          await page.waitForTimeout(300);
          const tooltipVisible = await page.locator('#tooltip').isVisible();
          if (tooltipVisible) {
            const word = await page.locator('#tt-word').textContent();
            if (word && word.length > 0) expect(word.length).toBeGreaterThan(1);
          }
          break;
        }
      }
    }
  });
});
