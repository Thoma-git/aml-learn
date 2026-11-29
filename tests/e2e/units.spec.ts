import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('derivation steps reveal one at a time, and "Show all" shows them all', async ({ page }) => {
  await page.goto('m3/m3-4/');
  await page.locator('details[data-layer="L3"] > summary').click();
  const d = page.locator('details[data-layer="L3"] [data-derivation]');
  const count = d.locator('[data-step-count]');
  await expect(count).toHaveText('Step 1 of 5');
  await d.getByRole('button', { name: 'Next step →' }).click();
  await expect(count).toHaveText('Step 2 of 5');
  await d.getByRole('button', { name: 'Show all' }).click();
  await expect(count).toHaveText('Step 5 of 5');
  await expect(d.locator('[data-step].is-hidden')).toHaveCount(0);
});

test('the depth switch opens every layer', async ({ page }) => {
  await page.goto('m3/m3-6/');
  await expect(page.locator('details[data-layer="L3"]')).not.toHaveAttribute('open');
  await page.getByRole('radio', { name: 'Everything' }).click();
  for (const layer of ['L1', 'L2', 'L3', 'examples', 'insights', 'L4']) {
    await expect(page.locator(`details[data-layer="${layer}"]`)).toHaveAttribute('open');
  }
});

test('the LASSO geometry widget works with the keyboard alone', async ({ page }) => {
  await page.goto('m3/m3-7/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  // islands hydrate when visible; Astro removes the ssr attribute once they have
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  // the ridge solution moves with β̂; the LASSO one may stay on its corner, which is the point
  const readout = widget.locator('p.font-mono').nth(0);
  const before = await readout.textContent();
  const handle = widget.getByRole('slider', { name: 'least-squares solution β̂ (unconstrained)' }).first();
  await handle.focus();
  await page.keyboard.press('Shift+ArrowUp');
  await page.keyboard.press('Shift+ArrowUp');
  await expect(readout).not.toHaveText(before ?? '');
});

test('the bias–variance bars change the degree with the arrow keys', async ({ page }) => {
  await page.goto('m3/m3-4/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(widget.locator('figcaption')).toContainText('Degree 3:');
  await widget.locator('[role="button"][aria-pressed="true"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(widget.locator('figcaption')).toContainText('Degree 4:');
});

for (const path of ['m3/m3-2/', 'm3/m3-4/', 'm3/m3-7/', 'm1/m1-1/', 'm1/m1-5/', 'm1/m1-9/', 'm1/m1-14/']) {
  test(`no serious accessibility violations on a widget page /${path}`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole('radio', { name: 'Everything' }).click();
    await page.locator('figure[data-widget]').first().scrollIntoViewIfNeeded();
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')})`)).toEqual([]);
  });
}

const WRITTEN = [...Array.from({ length: 14 }, (_, k) => `m1/m1-${k + 1}/`), ...Array.from({ length: 8 }, (_, k) => `m3/m3-${k + 1}/`)];

test('no written unit is wider than the screen (no sideways scrolling on phones)', async ({ page }) => {
  for (const path of WRITTEN) {
    await page.goto(path);
    const [inner, scroll] = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    expect(scroll, path).toBeLessThanOrEqual(inner);
  }
});
