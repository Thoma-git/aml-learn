import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = '/aml-learn/';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test('home suggests a first unit and shows a roadmap whose parts open in place', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /Start here M1\.1/ })).toBeVisible();
  const kernels = page.locator('#track-kernels');
  await expect(kernels.locator('[data-track-text]')).toHaveText('0 of 11 · needs M3.2 first');
  await expect(kernels.locator('[data-unit-id="M4.1"]')).toBeHidden();
  await kernels.locator('summary').click();
  await expect(kernels.locator('[data-unit-id="M4.1"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('progress can be reset and the reset undone', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('aml:progress'))
      localStorage.setItem('aml:progress', JSON.stringify({ visited: ['M1.1', 'M2.1'], understood: ['M1.1', 'M2.1'], last: 'M1.1' }));
  });
  await page.goto('#track-learning-problem');
  const track = page.locator('#track-learning-problem');
  const text = track.locator('[data-track-text]');
  await expect(text).toContainText('1 of 12');
  // the reset button is an island that loads once it scrolls into view
  await track.locator('astro-island > div').scrollIntoViewIfNeeded();
  await track.getByRole('button', { name: 'Reset this part' }).click();
  await track.getByRole('button', { name: 'Yes, reset' }).click();
  await expect(text).toContainText('0 of 12');
  await expect(page.locator('#track-inference [data-track-text]')).toContainText('1 of 11');
  await track.getByRole('button', { name: 'Undo' }).click();
  await expect(text).toContainText('1 of 12');
});

test('the connections page shows the full map', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('map/');
  const nodes = page.locator('[data-map] .map-node');
  expect(await nodes.count()).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test('the pipeline bar persists across client-side navigation and follows the stage', async ({ page }) => {
  await page.goto('m3/m3-4/');
  const bar = page.getByRole('navigation', { name: 'Learning pipeline' });
  await expect(bar.locator('[aria-current="step"]')).toContainText('Validation');
  await bar.evaluate((el) => ((el as HTMLElement & { __marker?: number }).__marker = 42));
  await page.getByRole('link', { name: /Next on the recommended path/ }).click();
  await expect(page).toHaveURL(/\/aml-learn\/m3\/m3-5\/$/);
  await expect(bar.locator('[aria-current="step"]')).toContainText('Objective');
  // same DOM node: the bar was not re-mounted, so its highlight could animate
  expect(await bar.evaluate((el) => (el as HTMLElement & { __marker?: number }).__marker)).toBe(42);
});

test('marking a unit as understood shows on the map', async ({ page }) => {
  await page.goto('m1/m1-1/');
  const mark = page.getByRole('button', { name: 'I understand this' });
  // the button is an island: a click before it has loaded does nothing
  await expect(page.locator('astro-island[ssr]').filter({ has: mark })).toHaveCount(0);
  await mark.click();
  await expect(page.getByRole('button', { name: 'Marked as understood' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('');
  await expect(page.locator('#roadmap [data-unit-id="M1.1"] [data-state]')).toHaveText('Done');
  await expect(page.locator('#roadmap [data-unit-id="M1.2"] [data-state]')).toHaveText('Ready now');
  await expect(page.getByRole('link', { name: /Suggested next M1\.2/ })).toBeVisible();
  await page.goto('map/');
  await expect(page.locator('[data-map] [data-unit-id="M1.1"]')).toHaveAttribute('data-status', 'understood');
  // M1.2 builds only on M1.1, so it is now ready
  await expect(page.locator('[data-map] [data-unit-id="M1.2"]')).toHaveAttribute('data-ready', 'yes');
});

test('every internal link on the main pages resolves under the base path', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of ['', 'map/', 'm3/', 'm3/m3-4/', 'glossary/', 'about/', 'search/', 'review/']) {
    await page.goto(path);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const href of hrefs) {
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      expect(href, `link outside the base path on ${path}`).toMatch(/^\/aml-learn\//);
      seen.add(href.split('#')[0]!);
    }
  }
  for (const href of seen) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
  }
});

for (const path of ['', 'map/', 'm3/m3-4/', 'm3/', 'm4/m4-0/', 'glossary/', 'about/', 'review/', 'projects/', 'projects/backprop-from-scratch/']) {
  test(`no serious accessibility violations on /${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).options({ resultTypes: ['violations'] }).setLegacyMode(true).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
}

test('a project brief is linked from the roadmap and its module, and hides what you should see', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('m4/');
  await expect(page.getByRole('link', { name: /Forecast the CO₂ curve/ })).toBeVisible();
  await page.goto('#track-kernels');
  await page.locator('#track-kernels').getByRole('link', { name: /Forecast the CO₂ curve/ }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}projects/co2-forecast/$`));
  const step = page.locator('[data-milestone]').first();
  const answer = step.locator('[data-part="expect"]');
  await expect(answer.locator('p').first()).toBeHidden();
  await answer.locator('summary').click();
  await expect(answer.locator('p').first()).toBeVisible();
  await page.goto('projects/');
  expect(await page.locator('main a[href*="/projects/"]').count()).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});

test('dark theme survives navigation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('aml:theme', 'dark'));
  await page.goto('m1/m1-1/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('link', { name: /Next on the recommended path/ }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}m1/m1-2/$`));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('exponents are smaller than their base (the formulas match the KaTeX stylesheet)', async ({ page }) => {
  await page.goto('m3/m3-8/');
  // one formula from the text (rendered by rehype-katex) and one from the symbol strip (rendered by Symbols.astro)
  for (const formula of [page.locator('main p .katex:has(.msupsub)').first(), page.locator('.katex:has(.msupsub)').first()]) {
    const ratio = await formula.evaluate((k) => {
      const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
      return size(k.querySelector('.msupsub .mtight .mord')!) / size(k);
    });
    expect(ratio).toBeLessThan(0.85);
  }
});
