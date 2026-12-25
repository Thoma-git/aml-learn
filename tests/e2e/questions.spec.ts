import { expect, test } from '@playwright/test';

test('questions and their answers start closed; marks fill the review page and can be cleared', async ({ page }) => {
  await page.goto('m4/m4-9/');
  const q = page.locator('#q1');
  const answer = q.locator('[data-answer]');
  await expect(q).not.toHaveAttribute('open');
  await expect(q.getByText('Hint')).toHaveCount(0);
  await q.locator('> summary').click();
  await expect(answer.getByText('Far from the training inputs')).toBeHidden();
  await answer.getByText('Show answer').click();
  await expect(answer.getByText('Far from the training inputs')).toBeVisible();
  await answer.getByRole('button', { name: 'Review again' }).click();
  await expect(q.locator('[data-mark-badge]')).toHaveText('↻ review');

  await page.goto('');
  await page.getByRole('link', { name: '1 question to review' }).click();
  await page.getByRole('link', { name: /Where is the predictive variance/ }).click();
  // the link opens the question, never the answer
  await expect(page.locator('#q1')).toHaveAttribute('open');
  await expect(page.locator('#q1 [data-answer]')).not.toHaveAttribute('open');
  await page.locator('#q1').getByText('Show answer').click();
  await page.locator('#q1').getByRole('button', { name: 'Review again' }).click();
  await expect(page.locator('#q1 [data-mark-badge]')).toHaveText('');
  await page.goto('review/');
  await expect(page.getByText('Nothing to review.')).toBeVisible();
});

test('"show all answers" opens every answer and is remembered', async ({ page }) => {
  await page.goto('m3/m3-6/');
  const toggle = page.getByRole('switch', { name: 'Show all answers' });
  await expect(page.locator('astro-island[ssr]').filter({ has: toggle })).toHaveCount(0);
  await toggle.click();
  await expect(page.locator('[data-answer]:not([open])')).toHaveCount(0);
  await expect(page.locator('[data-question] [data-step].is-hidden')).toHaveCount(0);
  await page.goto('m4/m4-9/');
  await expect(page.locator('[data-answer]:not([open])')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Show all answers' }).click();
  await expect(page.locator('[data-question][open]')).toHaveCount(0);
});

test('a figure question notices the right setting, and only while it is open', async ({ page }) => {
  await page.goto('m4/m4-9/');
  const figure = page.locator('#fig-gp-regression');
  await figure.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(#fig-gp-regression)')).not.toHaveAttribute('ssr');
  const ell = figure.getByRole('slider', { name: 'lengthscale ℓ' });
  const q = page.locator('#q4');
  const solved = q.locator('[data-solved]');
  // solved while the question is closed: opening it does not count
  await ell.press('Home');
  await q.locator('> summary').click();
  await page.waitForTimeout(1300);
  await expect(solved).toHaveText('');
  await ell.press('End');
  await ell.press('Home');
  await expect(solved).toContainText('That’s it');
  await expect(q.locator('[data-mark-badge]')).toHaveText('✓ got it');
  await expect(q.locator('[data-answer]')).not.toHaveAttribute('open');
});

test('a figure question of another module works, across the tabs of its figure', async ({ page }) => {
  await page.goto('m3/m3-9/');
  const figure = page.locator('#fig-averaging');
  await figure.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(#fig-averaging)')).not.toHaveAttribute('ssr');
  await page.locator('#q5 > summary').click();
  await figure.getByText('two estimators, best weights').click();
  const c = figure.getByRole('slider', { name: 'covariance c' });
  for (let i = 0; i < 10; i++) await c.press('ArrowLeft'); // 1.5 → 1.0
  await expect(page.locator('#q5 [data-solved]')).toContainText('That’s it');
});

test('without JavaScript every answer can still be opened', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${baseURL}m4/m4-9/`);
  await page.locator('#q1 > summary').click();
  await page.locator('#q1').getByText('Show answer').click();
  await expect(page.locator('#q1').getByText('Far from the training inputs')).toBeVisible();
  await context.close();
});
