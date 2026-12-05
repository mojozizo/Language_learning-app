import { test, expect } from '@playwright/test';

test.describe('Sentence Selection', () => {
  test('translate endpoint returns translation or explicit unconfigured error', async ({ page }) => {
    const resp = await page.request.post('/api/v1/translate', {
      data: { text: 'Das Haus ist groß' },
    });
    const data = await resp.json();
    expect(data.text).toBe('Das Haus ist groß');
    expect(data).toHaveProperty('translation');
    expect(data).toHaveProperty('provider');
    if (resp.status() === 503) {
      expect(data.error).toBeTruthy();
    } else {
      expect(resp.ok()).toBeTruthy();
    }
  });

  test('single word lookup still uses Wiktionary', async ({ page }) => {
    const resp = await page.request.get('/api/v1/lookup/Haus');
    expect(resp.ok()).toBeTruthy();
    const data = await resp.json();
    expect(data).toHaveProperty('definitions');
    expect(data).toHaveProperty('found');
  });
});
