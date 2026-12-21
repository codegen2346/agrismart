import { test, expect } from '@playwright/test';

// Officer → farmer broadcast, in separate browser contexts (separate sessions/cookies).
// Uses the local *test* accounts seeded in development. Every alert is a TEST message and is revoked at the end.

async function signIn(page, name) {
  await page.goto('/');
  await page.getByText('Local test accounts (development only)').click();
  await page.getByRole('button', { name: new RegExp(`^${name} —`) }).click();
}

async function noHorizontalScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

// Officer portal: the sidebar (desktop) or bottom bar (mobile) opens the broadcast pages; inside, a segmented
// control with Create / Active / Scheduled / Drafts / History / Analytics tabs switches between them.

async function openCreateAlert(page) {
  const side = page.locator('.sidebar .nav-item').filter({ hasText: 'Create Alert' });
  if (await side.isVisible()) await side.click();
  else await page.locator('.bottom-nav button').filter({ hasText: 'Create' }).click();
  await expect(page.getByLabel('Alert title')).toBeVisible();
}

// Sign-out lives in the profile menu at the top right.
async function signOut(page) {
  await page.locator('.user-trigger').click();
  await page.getByRole('menuitem', { name: /Sign out/i }).click();
}

test('officer publishes a targeted alert; only Farmer A receives it live; ack, feedback, analytics, revoke', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'multi-context flow runs once on desktop');
  test.setTimeout(180_000);
  const stamp = Date.now();
  const title = `TEST: Brown planthopper watch ${stamp}`;
  const help = `Please help identify the pest (test ${stamp}).`;
  const [oc, ac, bc, cc] = await Promise.all([1, 2, 3, 4].map(() => browser.newContext()));
  const officer = await oc.newPage();
  const fa = await ac.newPage();
  const fb = await bc.newPage();
  const fc = await cc.newPage();

  // Farmers are already signed in and waiting (no reload later): proves live delivery.
  await signIn(fa, 'Test Farmer A');
  await signIn(fb, 'Test Farmer B');
  await signIn(fc, 'Test Farmer C');
  await expect(fa.getByTestId('notification-bell')).toBeVisible();
  const badgeText = async (p) => ((await p.getByTestId('unread-badge').count()) ? Number(await p.getByTestId('unread-badge').innerText()) : 0);
  const [a0, b0, c0] = [await badgeText(fa), await badgeText(fb), await badgeText(fc)];

  // 1–5: officer creates, targets Srikakulam + Paddy, previews the recipient count, publishes.
  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await openCreateAlert(officer);
  await officer.getByLabel('Alert title').fill(title);
  await officer.getByLabel('Category').selectOption('pest_warning');
  await officer.getByLabel('Severity').selectOption('warning');
  await officer.getByLabel('Alert description').fill('TEST MESSAGE for the demo. Brown planthopper activity reported in nearby paddy fields.');
  await officer.getByLabel('Recommended farmer action').fill('Inspect the base of plants; contact your Agricultural Extension Officer before spraying.');
  await officer.getByRole('group', { name: 'Target district' }).getByRole('button', { name: 'Srikakulam' }).click();
  await officer.getByRole('group', { name: 'Target crops' }).getByRole('button', { name: 'Rice (Paddy)' }).click();
  await officer.getByLabel('Source name').fill('District Agriculture Office (test)');
  await officer.getByLabel('Requires acknowledgement from farmers').check();
  await expect(officer.getByLabel('Mark as TEST message (shown to farmers as a test)')).toBeChecked();
  await officer.getByRole('button', { name: /Review before publishing/ }).click();
  await expect(officer.getByTestId('eligible-count')).toHaveText('1');
  await officer.getByTestId('confirm-broadcast').click();
  await expect(officer.getByTestId('broadcast-notice')).toContainText('Published to 1 farmer inbox');

  // 6: Farmer A gets it without refreshing.
  await expect.poll(() => badgeText(fa), { timeout: 30_000 }).toBe(a0 + 1);
  await expect(fa.getByTestId('new-alert-toast')).toContainText(title.slice(0, 20));
  // 7: Farmers B and C receive nothing.
  await fb.waitForTimeout(3000);
  expect(await badgeText(fb)).toBe(b0);
  expect(await badgeText(fc)).toBe(c0);

  // 8: Farmer A opens the inbox from the bell and acknowledges.
  await fa.getByTestId('notification-bell').click();
  await fa.getByRole('button', { name: /Open alert inbox|హెచ్చరికల ఇన్‌బాక్స్/ }).click();
  const card = fa.locator('article', { hasText: title });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Test Officer (Srikakulam & Kakinada)');
  await card.getByRole('button', { name: 'Acknowledge' }).click();
  await expect(card.getByText('Acknowledged').first()).toBeVisible();

  // 10: Farmer A requests assistance.
  await card.getByRole('button', { name: 'View details' }).click();
  await card.getByRole('radio', { name: 'Need assistance' }).click();
  await card.getByLabel('Optional description').fill(help);
  await card.getByRole('button', { name: 'Send' }).click();
  await expect(card.getByText('Response sent to the officer.')).toBeVisible();

  // 9 + 11: officer analytics and the assistance request.
  await officer.getByRole('tab', { name: /^Active$/ }).click();
  const row = officer.locator('article', { hasText: title });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Analytics' }).click();
  const an = officer.getByTestId('alert-analytics');
  await expect(an.getByTestId('funnel-Published inbox records')).toHaveText('1');
  await expect(an.getByTestId('funnel-Acknowledged')).toHaveText('1');
  await expect(an.getByTestId('funnel-Delivered to app')).toHaveText('1');
  await expect(officer.locator('li', { hasText: help })).toContainText('Test Farmer A');

  // 12–13: revoke; it leaves Farmer A's active feed live, with a withdrawal notice.
  await officer.getByRole('tab', { name: /^Active$/ }).click();
  await row.getByRole('button', { name: 'Revoke' }).click();
  await row.getByLabel('Reason').fill(`Demo complete — test alert withdrawn ${stamp}`);
  await row.getByRole('button', { name: 'Confirm' }).click();
  await expect(officer.getByText(/Alert revoked/)).toBeVisible();
  await expect(fa.locator('article', { hasText: title })).toHaveCount(0, { timeout: 30_000 });
  await expect(fa.getByText(`Demo complete — test alert withdrawn ${stamp}`, { exact: false })).toBeVisible();

  await Promise.all([oc, ac, bc, cc].map((c) => c.close()));
});

test('logout clears the previous farmer\'s notifications', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only');
  await signIn(page, 'Test Farmer A');
  await expect(page.getByTestId('notification-bell')).toBeVisible();
  await signOut(page);
  await expect(page.getByText('Local test accounts (development only)')).toBeVisible();
  const me = await page.evaluate(async () => (await fetch('http://localhost:8000/api/auth/me', { credentials: 'include' })).status);
  expect(me).toBe(401);
});

test('farmer inbox and officer broadcast fit 360px without horizontal scrolling', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-360', 'mobile only');
  await signIn(page, 'Test Farmer A');
  await page.getByTestId('notification-bell').click();
  await page.getByRole('button', { name: /Open alert inbox|హెచ్చరికల ఇన్‌బాక్స్/ }).click();
  await expect(page.getByRole('heading', { name: /Officer Alerts|అధికారి హెచ్చరికలు/ })).toBeVisible();
  await noHorizontalScroll(page);
  await signOut(page);
  await signIn(page, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await openCreateAlert(page);
  await expect(page.getByLabel('Alert title')).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByRole('tab', { name: /^Analytics$/ }).click();
  await expect(page.getByText('Farmer responses & follow-up')).toBeVisible();
  await noHorizontalScroll(page);
});

test('"Create test alert for Farmer A" button: published alert reaches Farmer A only', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'multi-context flow runs once on desktop');
  test.setTimeout(120_000);
  const [oc, ac, bc] = await Promise.all([1, 2, 3].map(() => browser.newContext()));
  const officer = await oc.newPage();
  const fa = await ac.newPage();
  const fb = await bc.newPage();
  await signIn(fa, 'Test Farmer A');
  await signIn(fb, 'Test Farmer B');
  await expect(fa.getByTestId('notification-bell')).toBeVisible();
  const badge = async (p) => ((await p.getByTestId('unread-badge').count()) ? Number(await p.getByTestId('unread-badge').innerText()) : 0);
  const [a0, b0] = [await badge(fa), await badge(fb)];

  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await openCreateAlert(officer);
  await officer.getByTestId('fill-test-alert').click();
  const title = await officer.getByLabel('Alert title').inputValue();
  expect(title).toMatch(/^TEST: /);
  await officer.getByRole('button', { name: /Review before publishing/ }).click();
  await expect(officer.getByTestId('eligible-count')).toHaveText('1');
  await officer.getByTestId('confirm-broadcast').click();
  await expect(officer.getByTestId('broadcast-notice')).toContainText('Published to 1 farmer inbox');

  await expect.poll(() => badge(fa), { timeout: 30_000 }).toBe(a0 + 1);
  await expect(fa.getByTestId('new-alert-toast')).toContainText('TEST: Paddy pest watch');
  await fb.waitForTimeout(2000);
  expect(await badge(fb)).toBe(b0);

  // Clean up: revoke the test alert.
  await officer.getByRole('tab', { name: /^Active$/ }).click();
  const row = officer.locator('article', { hasText: title });
  await row.getByRole('button', { name: 'Revoke' }).click();
  await row.getByLabel('Reason').fill('Test complete — withdrawn');
  await row.getByRole('button', { name: 'Confirm' }).click();
  await expect(officer.getByText(/Alert revoked/)).toBeVisible();
  await Promise.all([oc, ac, bc].map((c) => c.close()));
});
