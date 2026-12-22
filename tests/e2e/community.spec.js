import { test, expect } from '@playwright/test';

// Community-driven disease early warning — the complete jury demonstration, run twice with a reset in between.
// Separate browser contexts = separate sessions (officer, Farmer A scanner, Farmer E receiver, B/C non-receivers).

async function signIn(page, name) {
  await page.goto('/');
  await page.getByText('Local test accounts (development only)').click();
  await page.getByRole('button', { name: new RegExp(`^${name} —`) }).click();
}

async function nav(page, label) {
  await page.locator('.sidebar:visible, .bottom-nav:visible').first().waitFor();
  await page.locator('.sidebar .nav-item').filter({ hasText: label }).click();
}

const badge = async (p) => ((await p.getByTestId('unread-badge').count()) ? Number(await p.getByTestId('unread-badge').innerText()) : 0);
const loaded = (p) => expect(p.getByTestId('notification-bell')).not.toHaveAttribute('data-status', 'loading', { timeout: 20_000 });

async function resetDemo(officer) {
  await nav(officer, 'Overview');
  await officer.getByTestId('cs-reset').click();
  await officer.getByTestId('cs-reset-confirm').click();
  await expect(officer.getByTestId('cs-notice')).toContainText('Demo scenario reset');
  const group = officer.getByTestId('cs-group').first();
  await expect(group.getByTestId('cs-count')).toHaveText('4/5');
  await expect(group.getByTestId('cs-group-status')).toHaveText('Monitoring');
  await expect(officer.getByTestId('cs-incident')).toHaveCount(0);
}

async function scenario({ officer, fa, fb, fc, fe }) {
  // 1–2. Reset → officer dashboard shows 4/5 monitoring.
  await resetDemo(officer);
  await expect(officer.getByTestId('cs-card-Total community reports')).toHaveText('4');

  await Promise.all([fb, fc, fe].map(loaded));
  const [b0, c0, e0] = [await badge(fb), await badge(fc), await badge(fe)];

  // 3–6. Farmer A scans the labelled demo sample and submits the fifth observation.
  await fa.reload();
  await nav(fa, 'Disease Detection');
  const panel = fa.getByTestId('community-report');
  await panel.getByTestId('sample-rice_blast_demo').click();
  await panel.getByTestId('cr-analyze').click();
  const result = panel.getByTestId('cr-result');
  await expect(result).toContainText('Rice Blast');
  await expect(result).toContainText('Paddy');
  await expect(result).toContainText('Srikakulam, Andhra Pradesh');
  await expect(result).toContainText('not an AI diagnosis');
  await expect(panel.getByTestId('cr-submit')).toBeDisabled();            // consent required
  await panel.getByTestId('cr-consent').check();
  await panel.getByTestId('cr-submit').click();
  await expect(panel.getByTestId('cr-success')).toContainText('Community report submitted successfully.');

  // 7–8. Officer dashboard updates by itself (polling real backend state): 5/5, potential incident, notification.
  const group = officer.getByTestId('cs-group').first();
  await expect(group.getByTestId('cs-count')).toHaveText('5/5', { timeout: 15_000 });
  await expect(group.getByTestId('cs-group-status')).toHaveText('Officer Review Required');
  await expect(officer.getByTestId('cs-toast')).toContainText('New potential incident');
  await expect(officer.getByTestId('nav-badge-overview')).toHaveText('1', { timeout: 10_000 });
  const incident = officer.getByTestId('cs-incident');
  await expect(incident.getByTestId('cs-incident-status')).toHaveText('Awaiting Officer Verification');
  await expect(incident.getByTestId('cs-incident-count')).toHaveText('5');
  await expect(incident.getByTestId('cs-timeline').locator('li')).toHaveCount(5);

  // 9. Officer reviews the five anonymised reports.
  await incident.getByTestId('cs-view-reports').click();
  const rows = incident.getByTestId('cs-reports').locator('tbody tr');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('Reporter ');
  await expect(incident.getByTestId('cs-reports')).not.toContainText('Test Farmer');   // no names exposed
  await expect(incident.getByTestId('cs-prepare')).toBeDisabled();                     // verify first

  // 10. Verify the demo incident.
  await incident.getByTestId('cs-verify').click();
  await expect(incident.getByTestId('cs-incident-status')).toHaveText('Verified Demo Incident');

  // 11. Prepare broadcast (existing alert system, prefilled) → review shows recipients → explicit confirm.
  await incident.getByTestId('cs-prepare').click();
  await expect(officer.getByTestId('form-notice')).toContainText(/Alert #\d+ created/);
  const review = officer.getByTestId('broadcast-review');
  await expect(review.getByTestId('eligible-count')).toHaveText('2');                  // Farmers A and E
  await expect(review).toContainText('Paddy Disease Advisory — Test');
  await expect(review).toContainText('Rice (Paddy) farmers in Srikakulam');
  await expect(review).toContainText('TEST ADVISORY: Multiple suspected Rice Blast observations');
  await officer.getByTestId('confirm-broadcast').click();
  await expect(officer.getByTestId('community-surveillance')).toBeVisible();
  const adv = officer.getByTestId('cs-advisory');
  await expect(adv.getByTestId('cs-adv-eligible')).toHaveText('2');
  await expect(officer.getByTestId('cs-card-Published advisories')).toHaveText('1');

  // 12–13. Farmer E receives it live; B (cotton) and C (Kakinada) receive nothing.
  await expect.poll(() => badge(fe), { timeout: 30_000 }).toBe(e0 + 1);
  await expect(fe.getByTestId('new-alert-toast')).toContainText('Paddy Disease Advisory');
  await fb.waitForTimeout(2500);
  expect(await badge(fb)).toBe(b0);
  expect(await badge(fc)).toBe(c0);

  // 14–15. Farmer E acknowledges → officer analytics update.
  await fe.getByTestId('notification-bell').click();
  await fe.getByRole('button', { name: /Open alert inbox|హెచ్చరికల ఇన్‌బాక్స్/ }).click();
  const card = fe.locator('article', { hasText: 'Paddy Disease Advisory — Test' });
  await card.getByRole('button', { name: /Got it|సరే, అర్థమైంది/ }).click();
  await expect(card.getByRole('button', { name: /Got it|సరే, అర్థమైంది/ })).toHaveCount(0);
  await expect(adv.getByTestId('cs-adv-acks')).toHaveText('1', { timeout: 15_000 });

  // 16–17. Farmer E requests assistance → officer sees it.
  await card.getByRole('button', { name: /Details|వివరాలు/ }).click();
  await card.getByRole('radio', { name: /I need help|నాకు సహాయం కావాలి/ }).click();
  const helpText = `Spots on paddy leaves near the canal (${Date.now()})`;
  await card.locator('textarea').fill(helpText);
  await card.getByRole('button', { name: /^(Send|పంపండి)$/ }).click();
  await expect(adv.getByTestId('cs-adv-help')).toHaveText('1', { timeout: 15_000 });
  await nav(officer, 'Responses');
  await expect(officer.locator('li', { hasText: helpText })).toContainText('Test Farmer E');
}

test('community disease early warning: full demo twice, with reset', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'multi-context demonstration runs once on desktop');
  test.setTimeout(300_000);
  const ctx = await Promise.all([1, 2, 3, 4, 5].map(() => browser.newContext()));
  const [officer, fa, fb, fc, fe] = await Promise.all(ctx.map((c) => c.newPage()));
  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await signIn(fa, 'Test Farmer A');
  await signIn(fb, 'Test Farmer B');
  await signIn(fc, 'Test Farmer C');
  await signIn(fe, 'Test Farmer E');

  await scenario({ officer, fa, fb, fc, fe });

  // 18–19. Reset (removes the test advisory from Farmer E's feed) and repeat the whole workflow.
  await resetDemo(officer);
  await expect(fe.locator('article', { hasText: 'Paddy Disease Advisory — Test' })).toHaveCount(0, { timeout: 30_000 });
  await scenario({ officer, fa, fb, fc, fe });

  // Leave the demo ready for the jury: back to 4/5.
  await resetDemo(officer);
  await Promise.all(ctx.map((c) => c.close()));
});

test('duplicate community report from the same farmer is refused', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only');
  const oc = await browser.newContext();
  const ac = await browser.newContext();
  const officer = await oc.newPage();
  const fa = await ac.newPage();
  await signIn(officer, 'Test Officer \\(Srikakulam & Kakinada\\)');
  await resetDemo(officer);
  await signIn(fa, 'Test Farmer A');
  for (let i = 0; i < 2; i += 1) {
    await nav(fa, 'Disease Detection');
    const panel = fa.getByTestId('community-report');
    await panel.getByTestId('sample-rice_blast_demo').click();
    await panel.getByTestId('cr-analyze').click();
    await panel.getByTestId('cr-consent').check();
    await panel.getByTestId('cr-submit').click();
    if (i === 0) await expect(panel.getByTestId('cr-success')).toBeVisible();
    else await expect(panel.getByTestId('cr-error')).toContainText('already reported');
    await fa.reload();
  }
  await expect(officer.getByTestId('cs-group').first().getByTestId('cs-count')).toHaveText('5/5', { timeout: 15_000 });
  await resetDemo(officer);
  await Promise.all([oc, ac].map((c) => c.close()));
});
