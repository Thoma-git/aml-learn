import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readdirSync } from 'node:fs';

/** every unit page, from the unit files */
const UNIT_PATHS = readdirSync('src/content/units', { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => f.replace(/\.mdx$/, '/'))
  .sort();

/** the depth switch is an island: a click before it has loaded does nothing */
const showEverything = async (page: Page) => {
  const radio = page.getByRole('radio', { name: 'Everything' });
  await expect(page.locator('astro-island[ssr]').filter({ has: radio })).toHaveCount(0);
  await radio.click();
  const answers = page.getByRole('switch', { name: 'Show all answers' });
  if (!(await answers.count())) return;
  await expect(page.locator('astro-island[ssr]').filter({ has: answers })).toHaveCount(0);
  await answers.click();
  // opening everything moves the page under the pointer; hovering a formula term dims the others on purpose
  await page.mouse.move(0, 0);
};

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
  await showEverything(page);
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
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget.locator('figcaption')).toContainText('Degree 3:');
  await widget.locator('[role="button"][aria-pressed="true"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(widget.locator('figcaption')).toContainText('Degree 4:');
});

test('the log-likelihood handle moves with the arrow keys and snaps to the sample mean', async ({ page }) => {
  await page.goto('m2/m2-4/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const handle = widget.getByRole('slider', { name: 'μ' });
  await handle.focus();
  // from μ = 42 towards Ȳ = 43.35: steps of 0.5 (Shift) and 0.05; the handle snaps within 0.08
  for (let k = 0; k < 2; k++) await page.keyboard.press('Shift+ArrowRight');
  for (let k = 0; k < 6; k++) await page.keyboard.press('ArrowRight');
  await expect(widget.locator('figcaption')).toContainText('At the maximum');
});

test('EM alternates E- and M-steps from the keyboard', async ({ page }) => {
  await page.goto('m2/m2-11/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const step = widget.getByRole('button', { name: /E-step/ });
  await step.focus();
  await page.keyboard.press('Enter');
  await expect(widget.getByRole('button', { name: /M-step/ })).toBeVisible();
});

test('the GP widget adds observations from the keyboard', async ({ page }) => {
  await page.goto('m4/m4-9/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget.locator('figcaption')).toContainText('5 observations');
  await widget.getByRole('button', { name: 'Add an observation' }).focus();
  await page.keyboard.press('Enter');
  await expect(widget.locator('figcaption')).toContainText('6 observations');
});

test('the sequential GP lab moves the next input with the arrow keys', async ({ page }) => {
  await page.goto('m4/m4-12/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const handle = widget.getByRole('slider', { name: 'next input x_t' });
  await expect(handle).toHaveAttribute('aria-valuetext', 'x_t = 2.20');
  await handle.focus();
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(handle).toHaveAttribute('aria-valuetext', 'x_t = 1.70');
});

test('SVM points move with the arrow keys and the street updates', async ({ page }) => {
  await page.goto('m5/m5-5/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const caption = widget.locator('figcaption');
  const before = await caption.textContent();
  const handle = widget.getByRole('slider', { name: 'point 1, class +1' });
  await handle.focus();
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(caption).not.toHaveText(before ?? '');
});

test('the toolkit strip switches tools with the arrow keys', async ({ page }) => {
  await page.goto('m5/m5-11/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await widget.getByRole('tab', { name: /KKT conditions/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(widget.getByRole('tab', { name: /Hard-margin SVM/ })).toHaveAttribute('aria-selected', 'true');
});

test('dragging one die face by keyboard rescales the others', async ({ page }) => {
  await page.goto('m6/m6-1/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const six = widget.getByRole('slider', { name: 'probability of face 6' });
  await expect(six).toHaveAttribute('aria-valuetext', 'face 6: probability 0.50');
  await six.focus();
  await page.keyboard.press('Shift+ArrowUp');
  await expect(six).toHaveAttribute('aria-valuetext', 'face 6: probability 0.60');
  await expect(widget.getByRole('slider', { name: 'probability of face 5' })).toHaveAttribute('aria-valuetext', 'face 5: probability 0.16');
  await widget.getByRole('button', { name: 'fair' }).click();
  await expect(widget.locator('figcaption')).toContainText('1.792 nats');
});

test('the point on the probability simplex moves with the arrow keys', async ({ page }) => {
  await page.goto('m6/m6-4/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const handle = widget.getByRole('slider', { name: 'distribution on three outcomes' });
  const before = await handle.getAttribute('aria-valuetext');
  await handle.focus();
  await page.keyboard.press('Shift+ArrowUp');
  await expect(handle).not.toHaveAttribute('aria-valuetext', before ?? '');
  await expect(handle).toHaveAttribute('aria-valuetext', /p = \(0\.\d\d, 0\.\d\d, 0\.\d\d\)/);
});

test('observing a node in the d-separation explorer blocks the chain', async ({ page }) => {
  await page.goto('m7/m7-5/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget).toContainText('A and C are dependent given ∅');
  const b = widget.getByRole('button', { name: 'B', exact: true });
  await b.focus();
  await page.keyboard.press('Enter');
  await expect(b).toHaveAttribute('aria-pressed', 'true');
  await expect(widget).toContainText('A ⊥⊥ C | B');
});

test('moving a mean in the MMD explorer by keyboard changes the MMD', async ({ page }) => {
  await page.goto('m7/m7-7/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const caption = widget.locator('figcaption');
  const before = await caption.textContent();
  const handle = widget.getByRole('slider', { name: 'mean of q' });
  await handle.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(handle).toHaveAttribute('aria-valuetext', 'mean of q 1.00');
  await expect(caption).not.toHaveText(before ?? '');
});

test('the rectangle game runs 1,000 trials and reports the failure rate', async ({ page }) => {
  await page.goto('m8/m8-4/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await widget.getByRole('button', { name: /Run 1,000 trials/ }).click();
  await expect(widget).toContainText('of trials. Bound 4e^(−nε/4)');
});

test('the shattering playground shows that five points defeat rectangles', async ({ page }) => {
  await page.goto('m8/m8-10/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget).toContainText('16 of 16 labellings realised');
  await widget.getByRole('button', { name: '5 points: fails' }).click();
  await expect(widget).toContainText('not shattered');
  const handle = widget.getByRole('slider', { name: 'point 1' });
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(handle).toHaveAttribute('aria-valuetext', 'point 1 at (0.18, 0.50)');
});

test('the AdaBoost stepper fits the next stump and the previous one becomes a coin flip', async ({ page }) => {
  await page.goto('m3/m3-11/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget.locator('figcaption')).toContainText('Round 1:');
  await widget.getByRole('button', { name: 'Fit the next stump' }).focus();
  await page.keyboard.press('Enter');
  await expect(widget.locator('figcaption')).toContainText('Round 2:');
  await expect(widget.locator('figcaption')).toContainText('exactly ½');
});

test('the backprop stepper runs the forward pass and one gradient step from the keyboard', async ({ page }) => {
  await page.goto('m10/m10-3/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  const next = widget.getByRole('button', { name: /^Next/ });
  await next.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
  await expect(widget).toContainText('= ½(2 − 1)² = 0.5');
  await widget.getByRole('button', { name: /Gradient step/ }).focus();
  await page.keyboard.press('Enter');
  await expect(widget.locator('svg').first()).toContainText('ℒ = 0.01361');
});

test('the residual path explorer adds a block to the path from the keyboard', async ({ page }) => {
  await page.goto('m10/m10-6/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget).toContainText('path term J₃J₁ · depth 2');
  const block = widget.getByRole('button', { name: 'g₂ (block 2): skipped' });
  await block.focus();
  await page.keyboard.press('Enter');
  await expect(widget.getByRole('button', { name: 'g₂ (block 2): used' })).toHaveAttribute('aria-pressed', 'true');
  await expect(widget).toContainText('path term J₃J₂J₁ · depth 3');
});

test('the attention lab: moving the query by keyboard changes the weights', async ({ page }) => {
  await page.goto('m11/m11-1/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget).toContainText('Entropy of the weights 1.20');
  const q = widget.getByRole('slider', { name: 'query', exact: true });
  await q.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(widget).not.toContainText('Entropy of the weights 1.20');
});

test('the causal mask: changing a word changes only the rows from that word on', async ({ page }) => {
  await page.goto('m11/m11-5/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget).toContainText('Rows 1–4 stay exactly the same');
  const slider = widget.getByRole('slider', { name: /change word number/ });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(widget).toContainText('Rows 1–5 stay exactly the same');
  await widget.getByLabel(/causal mask/).uncheck();
  await expect(widget).toContainText('Without the mask rows 1–5 change too');
});

test('the convexity lab flags a chord that dips below the graph', async ({ page }) => {
  await page.goto('m0/m0-5/');
  const widget = page.locator('figure[data-widget]').first();
  await widget.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(figure[data-widget])').first()).not.toHaveAttribute('ssr');
  await expect(widget).toContainText('The chord lies on or above the graph');
  await widget.getByRole('radio', { name: 'x⁴ − 2x²', exact: true }).click();
  await expect(widget).toContainText('The graph rises above the chord');
  const end = widget.getByRole('slider', { name: 'chord, right end' });
  await end.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowLeft');
  await expect(end).toHaveAttribute('aria-valuetext', /chord end at x = /);
});

for (const path of UNIT_PATHS) {
  test(`no serious accessibility violations on unit page /${path}`, async ({ page }) => {
    await page.goto(path);
    await showEverything(page);
    // units without a widget still have figures, formulas and symbol cards to check
    const widget = page.locator('figure[data-widget]').first();
    if (await widget.count()) await widget.scrollIntoViewIfNeeded();
    // only violations are read, and the site has no iframes: skipping the records of passing nodes and
    // the extra page that merges frames gives the same verdict in less than half the time
    const results = await new AxeBuilder({ page }).options({ resultTypes: ['violations'] }).setLegacyMode(true).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')})`)).toEqual([]);
  });
}

test('symbol cards open from formula terms and from the symbol strip', async ({ page, isMobile }) => {
  await page.goto('m1/m1-3/');
  const card = page.locator('#sym-card');
  const term = page.locator('.katex [data-sym="sigma"]').first();
  await term.scrollIntoViewIfNeeded();
  if (isMobile) await term.tap();
  else await term.hover();
  await expect(card).toBeVisible();
  await expect(card).toContainText('noise level');
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();

  // keyboard: the strip symbols are buttons that open the same card
  const trigger = page.locator('[data-sym-trigger="E"]');
  await trigger.focus();
  await expect(card).toContainText('the experiment');
  await expect(trigger).toHaveAttribute('aria-describedby', 'sym-card');
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
});

test('the Gibbs builder: risks move with the arrow keys, and β = 0 gives every hypothesis 1/5', async ({ page }) => {
  await page.goto('m1/m1-4/');
  const bar = page.getByRole('slider', { name: 'risk of hypothesis h1' });
  await bar.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island').filter({ has: bar })).not.toHaveAttribute('ssr');
  await bar.focus();
  await expect(bar).toHaveAttribute('aria-valuenow', '3');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(bar).toHaveAttribute('aria-valuenow', '2');
  const trace = page.locator('p[aria-live="polite"]', { hasText: 'weight' });
  await expect(trace).toContainText('h₁: R = 2.0');
  const beta = page.getByRole('slider', { name: 'inverse temperature β' }).first();
  await beta.fill('0');
  await expect(trace).toContainText('P = 1.000 ÷ 5.000 = 0.200');
});

for (const module of new Set(UNIT_PATHS.map((p) => p.split('/')[0]!))) {
  test(`no unit of ${module} is wider than the screen (no sideways scrolling on phones)`, async ({ page }) => {
    const screen = page.viewportSize()!.width;
    for (const path of UNIT_PATHS.filter((p) => p.startsWith(`${module}/`))) {
      await page.goto(path);
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      // compare with the screen, not with innerWidth: on phones innerWidth grows along with a page that is too wide
      for (const width of [screen, 360]) {
        await page.setViewportSize({ width, height: 800 });
        const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
        expect.soft(scroll, `${path} at ${width} px`).toBeLessThanOrEqual(width);
      }
    }
  });
}
