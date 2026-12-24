import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = '/aml-learn/';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test('home shows the start-here list and the full course map', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#start-title + p + ul li').first()).toBeVisible();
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
  await expect(page.locator('[data-map] [data-unit-id="M1.1"]')).toHaveAttribute('data-status', 'understood');
  // M1.2 builds only on M1.1, so it is now ready
  await expect(page.locator('[data-map] [data-unit-id="M1.2"]')).toHaveAttribute('data-ready', 'yes');
});

test('every internal link on the main pages resolves under the base path', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of ['', 'm3/', 'm3/m3-4/', 'glossary/', 'about/', 'search/']) {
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

for (const path of ['', 'm3/m3-4/', 'm3/', 'glossary/', 'about/']) {
  test(`no serious accessibility violations on /${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).options({ resultTypes: ['violations'] }).setLegacyMode(true).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
}

test('dark theme survives navigation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('aml:theme', 'dark'));
  await page.goto('m1/m1-1/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('link', { name: /Next on the recommended path/ }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}m1/m1-2/$`));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
