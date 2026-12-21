import { test, expect } from '@playwright/test';

// Uses a SYNTHETIC card image rendered in the browser (test fixture only, not real soil data)
// to verify the OCR → parse → farmer-verification flow end to end. Needs internet the first time
// (tesseract.js downloads its English language data).
test('soil health card image is OCR-ed, flagged and requires confirmation', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only');
  test.setTimeout(180_000);
  await page.goto('/');
  await page.getByRole('button', { name: /Enter as Farmer/i }).click();
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Crop Recommendation' }).click();
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 420;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 420); g.fillStyle = '#000';
    g.font = '28px Arial';
    ['TEST FIXTURE SOIL HEALTH CARD', 'Date of sampling: 12/06/2025', 'pH 7.8', 'EC 0.45 dS/m',
     'Organic Carbon 0.52 %', 'Available Nitrogen 245 kg/ha', 'Available Phosphorus 18 kg/ha', 'Available Potassium 260 kg/ha']
      .forEach((t, i) => g.fillText(t, 30, 45 + i * 48));
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('radio', { name: /Upload Soil Health Card/i }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('#card-nitrogen')).toHaveValue('245', { timeout: 150_000 });
  await expect(page.locator('#card-ph')).toHaveValue('7.8');
  await expect(page.locator('#card-potassium')).toHaveValue('260');
  // Not confirmed yet → recommendation is blocked
  await page.locator('#state').selectOption('Andhra Pradesh');
  await page.getByRole('button', { name: /Find Suitable Crops/i }).click();
  await expect(page.getByText('Confirm the card values first').first()).toBeVisible();
  await page.getByLabel(/I have checked these values/).check();
  await page.getByRole('button', { name: /Find Suitable Crops/i }).click();
  await expect(page.getByText(/kg\/ha/).first()).toBeVisible();
  await expect(page.getByText('Agricultural rules only').first()).toBeVisible();
});
