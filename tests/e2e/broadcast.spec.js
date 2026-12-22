import { test, expect } from '@playwright/test';

// Officer → farmer broadcast, in separate browser contexts (separate sessions/cookies).
// Uses the local *test* accounts seeded in development. Every alert is a TEST message and is revoked at the end.

async function signIn(page, name) {
  await page.goto('/');
  await page.getByText('Local test accounts (development only)').click();
  await page.getByRole('button', { name: new RegExp(`^${name} —`) }).click();
}

/** Wait until the farmer's alerts have loaded, so the unread badge is a real starting count. */
async function alertsLoaded(page) {
  await expect(page.getByTestId('notification-bell')).not.toHaveAttribute('data-status', 'loading', { timeout: 20_000 });
}

async function noHorizontalScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

// Officer portal: four sections (Overview / New alert / Alerts / Responses) in the sidebar (desktop)
// or the bottom bar (mobile). The Alerts page has Live / Scheduled / Drafts / All sent filter chips.

async function officerNav(page, label) {
  await page.locator('.sidebar:visible, .bottom-nav:visible').first().waitFor();   // wait for the portal layout
  const side = page.locator('.sidebar .nav-item').filter({ hasText: label });
  if (await side.isVisible()) await side.click();
  else await page.locator('.bottom-nav button').filter({ hasText: label }).click();
}

async function openCreateAlert(page) {
  await officerNav(page, 'New alert');
  await expect(page.getByLabel('Alert title')).toBeVisible();
}

const next = (page) => page.getByRole('button', { name: /^(Next|Review)/ }).click();

/** Withdraw a live alert from the Alerts page (by alert id, or by a unique title). */
async function withdraw(officer, which, reason) {
  await officerNav(officer, 'Alerts');
  const row = typeof which === 'number' ? officer.getByTestId(`officer-alert-${which}`) : officer.locator('article', { hasText: which });
  await row.getByRole('button', { name: 'Withdraw' }).click();
  await row.getByLabel('Reason').fill(reason);
  await row.getByRole('button', { name: 'Confirm' }).click();
  await expect(officer.getByText(/Alert withdrawn/)).toBeVisible();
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
  const [oc, ac, bc, cc, dc] = await Promise.all([1, 2, 3, 4, 5].map(() => browser.newContext()));
  const officer = await oc.newPage();
  const fa = await ac.newPage();
  const fb = await bc.newPage();
  const fc = await cc.newPage();
  const fd = await dc.newPage();   // rice farmer outside the officer's districts

  // Farmers are already signed in and waiting (no reload later): proves live delivery.
  await signIn(fa, 'Test Farmer A');
  await signIn(fb, 'Test Farmer B');
  await signIn(fc, 'Test Farmer C');
  await signIn(fd, 'Test Farmer D');
  await Promise.all([fa, fb, fc, fd].map(alertsLoaded));
  const badgeText = async (p) => ((await p.getByTestId('unread-badge').count()) ? Number(await p.getByTestId('unread-badge').innerText()) : 0);
  const [a0, b0, c0, d0] = [await badgeText(fa), await badgeText(fb), await badgeText(fc), await badgeText(fd)];

  // 1–5: officer creates, targets Srikakulam + Paddy, previews the recipient count, publishes.
  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await openCreateAlert(officer);
  await officer.getByLabel('Alert title').fill(title);
  await officer.getByLabel('Category').selectOption('pest_warning');
  await officer.getByLabel('Severity').selectOption('warning');
  await officer.getByLabel('Alert description').fill('TEST MESSAGE for the demo. Brown planthopper activity reported in nearby paddy fields.');
  await officer.getByLabel('Recommended farmer action').fill('Inspect the base of plants; contact your Agricultural Extension Officer before spraying.');
  await next(officer);                                                        // step 2: who gets it
  await officer.getByRole('group', { name: 'Target district' }).getByRole('button', { name: 'Srikakulam' }).click();
  await officer.getByRole('group', { name: 'Target crops' }).getByRole('button', { name: 'Rice (Paddy)' }).click();
  await expect(officer.getByTestId('live-audience')).toContainText('Rice (Paddy) farmers in Srikakulam');
  await expect(officer.getByTestId('live-audience')).toContainText('2 farmers will receive this alert');   // Farmers A and E
  await next(officer);                                                        // step 3: when
  await officer.getByLabel('Source name').fill('District Agriculture Office (test)');
  await officer.getByLabel('Ask farmers to confirm they have seen it').check();
  await expect(officer.getByLabel('Mark as TEST message (shown to farmers as a test)')).toBeChecked();
  await next(officer);                                                        // step 4: review & publish
  await expect(officer.getByTestId('eligible-count')).toHaveText('2');
  await officer.getByTestId('confirm-broadcast').click();
  await expect(officer.getByTestId('broadcast-notice')).toContainText('Published to 2 farmer inboxes');

  // 6: Farmer A gets it without refreshing.
  await expect.poll(() => badgeText(fa), { timeout: 30_000 }).toBe(a0 + 1);
  await expect(fa.getByTestId('new-alert-toast')).toContainText(title.slice(0, 20));
  // 7: Farmers B, C and D (rice, but outside the officer's districts) receive nothing.
  await fb.waitForTimeout(3000);
  expect(await badgeText(fb)).toBe(b0);
  expect(await badgeText(fc)).toBe(c0);
  expect(await badgeText(fd)).toBe(d0);

  // 8: Farmer A opens the inbox from the bell and acknowledges.
  await fa.getByTestId('notification-bell').click();
  await fa.getByRole('button', { name: /Open alert inbox|హెచ్చరికల ఇన్‌బాక్స్/ }).click();
  const card = fa.locator('article', { hasText: title });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Test Officer (Srikakulam & Kakinada)');
  await card.getByRole('button', { name: 'Got it' }).click();
  await expect(card.getByText('Got it').first()).toBeVisible();
  await expect(card.getByRole('button', { name: 'Got it' })).toHaveCount(0);

  // 10: Farmer A asks for help.
  await card.getByRole('button', { name: 'Details' }).click();
  await card.getByRole('radio', { name: 'I need help' }).click();
  await card.getByLabel('Optional description').fill(help);
  await card.getByRole('button', { name: 'Send' }).click();
  await expect(card.getByText('Response sent to the officer.')).toBeVisible();

  // 9 + 11: officer analytics and the assistance request.
  await officerNav(officer, 'Alerts');
  const row = officer.locator('article', { hasText: title });
  await expect(row).toBeVisible();
  await expect(row.locator('[data-testid^="status-"]')).toHaveText('Live');
  await row.locator('summary').click();
  await row.getByRole('menuitem', { name: 'Responses & analytics' }).click();
  const an = officer.getByTestId('alert-analytics');
  await expect(an.getByTestId('funnel-Published inbox records')).toHaveText('2');   // Farmers A and E
  await expect(an.getByTestId('funnel-Acknowledged')).toHaveText('1');
  await expect(an.getByTestId('funnel-Delivered to app')).toHaveText('1');
  await expect(officer.locator('li', { hasText: help })).toContainText('Test Farmer A');

  // 12–13: revoke; it leaves Farmer A's active feed live, with a withdrawal notice.
  await withdraw(officer, title, `Demo complete — test alert withdrawn ${stamp}`);
  await expect(fa.locator('article', { hasText: title })).toHaveCount(0, { timeout: 30_000 });
  await expect(fa.getByText(`Demo complete — test alert withdrawn ${stamp}`, { exact: false })).toBeVisible();

  await Promise.all([oc, ac, bc, cc, dc].map((c) => c.close()));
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
  await officerNav(page, 'Responses');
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
  await Promise.all([fa, fb].map(alertsLoaded));
  const badge = async (p) => ((await p.getByTestId('unread-badge').count()) ? Number(await p.getByTestId('unread-badge').innerText()) : 0);
  const [a0, b0] = [await badge(fa), await badge(fb)];

  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await openCreateAlert(officer);
  // One tap creates the alert (saved as a draft) and opens the confirmation step.
  await officer.getByTestId('fill-test-alert').click();
  await expect(officer.getByTestId('form-notice')).toContainText(/Alert #\d+ created/);
  const alertId = Number((await officer.getByTestId('form-notice').innerText()).match(/#(\d+)/)[1]);
  await expect(officer.getByTestId('eligible-count')).toHaveText('1');
  const title = await officer.getByTestId('broadcast-review').locator('dd').first().innerText();
  expect(title).toMatch(/^TEST: Paddy pest watch/);
  await officer.getByTestId('confirm-broadcast').click();
  await expect(officer.getByTestId('broadcast-notice')).toContainText('Published to 1 farmer inbox');

  await expect.poll(() => badge(fa), { timeout: 30_000 }).toBe(a0 + 1);
  await expect(fa.getByTestId('new-alert-toast')).toContainText('TEST: Paddy pest watch');
  await fb.waitForTimeout(2000);
  expect(await badge(fb)).toBe(b0);

  // Clean up: withdraw the test alert.
  await withdraw(officer, alertId, 'Test complete — withdrawn');
  await Promise.all([oc, ac, bc].map((c) => c.close()));
});

test('overview "Broadcast alert" creates the alert in one tap; one confirm publishes it to matching farmers', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'multi-context flow runs once on desktop');
  test.setTimeout(120_000);
  const [oc, ac, bc] = await Promise.all([1, 2, 3].map(() => browser.newContext()));
  const officer = await oc.newPage();
  const fa = await ac.newPage();
  const fb = await bc.newPage();
  await signIn(fa, 'Test Farmer A');
  await signIn(fb, 'Test Farmer B');
  await Promise.all([fa, fb].map(alertsLoaded));
  const badge = async (p) => ((await p.getByTestId('unread-badge').count()) ? Number(await p.getByTestId('unread-badge').innerText()) : 0);
  const [a0, b0] = [await badge(fa), await badge(fb)];

  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  // The sample rows sit in the officer's own districts; the alert goes to the row's district and crop.
  const blastRow = officer.locator('tr', { hasText: 'Rice Blast' });
  await expect(blastRow).toContainText('Srikakulam, Andhra Pradesh');
  await blastRow.getByRole('button', { name: 'Broadcast alert' }).click();
  await expect(officer.getByTestId('form-notice')).toContainText(/Alert #\d+ created/);
  const alertId = Number((await officer.getByTestId('form-notice').innerText()).match(/#(\d+)/)[1]);
  const review = officer.getByTestId('broadcast-review');
  await expect(review.getByTestId('eligible-count')).toHaveText('2');
  await expect(review).toContainText('Rice (Paddy) farmers in Srikakulam');
  const title = await review.locator('dd').first().innerText();
  expect(title).toBe('TEST: Rice Blast watch for Paddy');
  await officer.getByTestId('confirm-broadcast').click();
  await expect(officer.getByTestId('broadcast-notice')).toContainText('Published to 2 farmer inboxes');

  await expect.poll(() => badge(fa), { timeout: 30_000 }).toBe(a0 + 1);
  await fb.waitForTimeout(2000);
  expect(await badge(fb)).toBe(b0);   // cotton farmer in the same district: not targeted

  await withdraw(officer, alertId, 'Test complete — withdrawn');
  await Promise.all([oc, ac, bc].map((c) => c.close()));
});
