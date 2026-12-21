import { test, expect } from '@playwright/test';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

// The app lands on the Dashboard after sign-in; open modules from the sidebar
// (desktop) or the bottom-bar "More" sheet (mobile).
async function openTab(page, name) {
  await page.locator('.sidebar:visible, .bottom-nav:visible').first().waitFor();   // wait for the signed-in layout
  const item = page.locator('.sidebar .nav-item').filter({ hasText: name });
  if (await item.isVisible()) return item.click();
  await page.locator('.bottom-nav button').filter({ hasText: 'More' }).click();
  await page.locator('.sheet-item').filter({ hasText: name }).click();
}

async function login(page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Enter as Farmer/i }).click();
  await openTab(page, 'Crop Recommendation');
  await expect(page.getByRole('heading', { name: /AI Crop Recommendation/i })).toBeVisible();
}

async function fillManualFarm(page, { season = 'kharif', npk = null } = {}) {
  await page.locator('#state').selectOption('Andhra Pradesh');
  await page.locator('#district').fill('Srikakulam');
  await page.locator('#farmArea').fill('3');
  await page.locator('#soilType').selectOption('clay_loam');
  await page.locator('#season').selectOption(season);
  await page.locator('.crop-section .crop-check input[type=checkbox]').first().check();
  await page.locator('#temperature').fill('28');
  await page.locator('#humidity').fill('83');
  await page.locator('#annualRainfall').fill('1450');
  await page.locator('#seasonRainfall').fill('1190');
  if (npk) {
    await page.getByRole('radio', { name: /Advanced soil analysis/i }).click();
    await page.locator('#nitrogen').fill(String(npk[0]));
    await page.locator('#phosphorus').fill(String(npk[1]));
    await page.locator('#potassium').fill(String(npk[2]));
    await page.locator('#ph').fill('6.5');
  }
}

test('advanced mode returns ML-backed ranked recommendations with reasons', async ({ page }, info) => {
  await login(page);
  await fillManualFarm(page, { npk: [90, 42, 43] });
  await page.getByRole('button', { name: /Find Suitable Crops/i }).click();
  const cards = page.locator('.crop-cards').first().locator('article');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThanOrEqual(1);
  expect(await cards.count()).toBeLessThanOrEqual(3);
  await expect(page.getByText('AI model + agricultural rules').first()).toBeVisible();
  await expect(cards.first()).toContainText('Rank #1');
  await expect(cards.first()).toContainText('Why this crop');
  // details & comparison
  await cards.first().getByRole('button', { name: /View details/i }).click();
  await expect(cards.first().getByText('Score breakdown')).toBeVisible();
  await cards.nth(0).getByRole('button', { name: /^Compare$/ }).click();
  if (await cards.count() > 1) {
    await cards.nth(1).getByRole('button', { name: /^Compare$/ }).click();
    await expect(page.getByRole('heading', { name: 'Crop comparison' })).toBeVisible();
    await expect(page.locator('.crop-compare canvas').first()).toBeVisible();
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/advanced-${info.project.name}.png`, fullPage: true });
});

test('basic mode works without soil values and shows low certainty', async ({ page }) => {
  await login(page);
  await fillManualFarm(page);
  await page.getByRole('button', { name: /Find Suitable Crops/i }).click();
  await expect(page.getByText('Agricultural rules only').first()).toBeVisible();
  await expect(page.getByText(/Certainty: Low/)).toBeVisible();
  await expect(page.getByText(/Get a soil test/)).toBeVisible();
});

test('client-side validation blocks invalid pH and negative nutrients', async ({ page }) => {
  await login(page);
  await fillManualFarm(page, { npk: [-5, 42, 43] });
  await page.locator('#ph').fill('15');
  await page.getByRole('button', { name: /Find Suitable Crops/i }).click();
  await expect(page.getByText('pH must be between 0 and 14')).toBeVisible();
  await expect(page.getByText('Cannot be negative')).toBeVisible();
});

test('language switching to Telugu translates the module and results', async ({ page }) => {
  await login(page);
  // Desktop: language select in the header. Mobile: the redesign moved it to Settings.
  const headerLang = page.locator('header select').first();
  if (await headerLang.isVisible()) {
    await headerLang.selectOption('te');
  } else {
    await openTab(page, 'Settings');
    await page.getByRole('button', { name: /తెలుగు/ }).click();
    await page.locator('.bottom-nav button').filter({ hasText: 'Crops' }).click();
  }
  await expect(page.getByRole('heading', { name: /AI పంట సిఫార్సు/ })).toBeVisible();
  await fillManualFarm(page);
  await page.getByRole('button', { name: /అనుకూల పంటలు కనుగొనండి/ }).click();
  await expect(page.getByText('వ్యవసాయ నియమాలు మాత్రమే').first()).toBeVisible();
  await expect(page.locator('.crop-cards article').first()).toContainText('ఈ పంట ఎందుకు');
});

test('no horizontal page scroll at 360px', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-360', 'mobile only');
  await login(page);
  await fillManualFarm(page, { npk: [90, 42, 43] });
  await page.getByRole('button', { name: /Find Suitable Crops/i }).click();
  await expect(page.locator('.crop-cards article').first()).toBeVisible();
  await page.locator('.crop-cards article').first().getByRole('button', { name: /View details/i }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-360.png`, fullPage: true });
});

test('backend unreachable shows a clear error', async ({ page }) => {
  await page.route('**://localhost:8000/**', (route) => route.abort());
  await login(page);
  await expect(page.getByText(/Recommendation server is not reachable/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Find Suitable Crops/i })).toBeDisabled();
});

test('existing navigation still works (regression)', async ({ page }) => {
  await login(page);
  for (const tab of ['Weather & Alerts', 'Market Prices', 'Crop Recommendation']) {
    await openTab(page, tab);
  }
  await expect(page.getByRole('heading', { name: /AI Crop Recommendation/ })).toBeVisible();
  await openTab(page, 'Weather & Alerts');
  await expect(page.getByRole('heading', { name: /Weather/ }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /AI Crop Recommendation/ })).toHaveCount(0);
});

test('sample farm button runs a real recommendation and labels it as a sample', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: /Enter as Farmer/i }).click();
  await openTab(page, 'Crop Recommendation');
  await page.getByRole('button', { name: /Try a sample farm/i }).click();
  await expect(page.getByTestId('sample-note')).toBeVisible();
  await expect(page.getByText(/Rank #1/).first()).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('#nitrogen')).toHaveValue('90');
  await expect(page.locator('#season')).toHaveValue('kharif');
  await page.locator('#ph').fill('6.8');
  await expect(page.getByTestId('sample-note')).toHaveCount(0);
});
