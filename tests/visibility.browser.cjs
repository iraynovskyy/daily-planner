// Optional real-browser smoke test. Point BASE_URL at an isolated seeded preview.
// Requires Playwright (or PLAYWRIGHT_MODULE) and Chromium/Chrome.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    // Offline runners may supply exact copies of the application's existing CDN assets.
    if (process.env.PREVIEW_ASSETS) {
      const assets = { 'pico.min.css': 'pico.css', 'htmx.min.js': 'htmx.js', 'Sortable.min.js': 'sortable.js' };
      await page.route('https://cdn.jsdelivr.net/**', route => {
        const file = assets[route.request().url().split('/').pop()];
        return file ? route.fulfill({ path: path.join(process.env.PREVIEW_ASSETS, file) }) : route.continue();
      });
    }
    page.setDefaultTimeout(10000);
    const base = process.env.BASE_URL || 'http://127.0.0.1:8001';
    await page.goto(base + '/login');
    await page.locator('[name=username]').fill(process.env.PREVIEW_USER || 'preview');
    await page.locator('[name=password]').fill(process.env.PREVIEW_PASSWORD || 'local-preview-password');
    await Promise.all([page.waitForURL('**/month/**'), page.getByRole('button', { name: 'Log in', exact: true }).click()]);
    const category = page.locator('.category').first();
    const row = category.locator('tbody > tr[data-habit-id]').first();
    const id = await row.getAttribute('data-habit-id');
    const order = await category.locator('tbody > tr[data-habit-id]').evaluateAll(rows => rows.map(r => r.dataset.habitId));
    const checks = await row.locator('input[type=checkbox]').evaluateAll(boxes => boxes.map(b => b.checked));
    const progress = await page.locator('progress').evaluateAll(items => items.map(p => p.value));
    assert.equal(await row.locator('[data-hide-habit]:visible').count(), 1, 'Each habit needs one reachable hide control');
    await row.locator('[data-hide-habit]:visible').click();
    assert.equal(await row.isVisible(), false, 'The whole row must disappear');
    assert.equal(await category.locator('[data-show-habits]').isVisible(), true);
    assert.equal((await category.locator('[data-hidden-count]').textContent()).trim(), 'Show hidden (1)');
    assert.deepEqual(await page.locator('progress').evaluateAll(items => items.map(p => p.value)), progress);
    await page.reload();
    assert.equal(await row.isVisible(), false, 'Reload must retain hidden rows');
    await category.locator('[data-show-habits]').click();
    assert.equal(await row.isVisible(), true);
    assert.deepEqual(await category.locator('tbody > tr[data-habit-id]').evaluateAll(rows => rows.map(r => r.dataset.habitId)), order);
    assert.deepEqual(await row.locator('input[type=checkbox]').evaluateAll(boxes => boxes.map(b => b.checked)), checks);
    await row.locator('[data-hide-habit]:visible').click();
    await page.goto(base + '/today');
    const dayRow = page.locator('.habit-row[data-habit-id="' + id + '"]');
    assert.equal(await dayRow.isVisible(), false, 'Month and Today share visibility');
    await dayRow.locator('xpath=ancestor::section').locator('[data-show-habits]').click();
    assert.equal(await dayRow.isVisible(), true);
    assert.equal(await page.evaluate(() => !!window.htmx), true, 'Load HTMX for the real swap check');
    const checkbox = dayRow.locator('input[type=checkbox]').first();
    const checked = await checkbox.isChecked();
    await Promise.all([
      page.waitForResponse(response => response.url().includes('/entries/') && response.ok()),
      checkbox.click(),
    ]);
    await page.waitForFunction(({ id, checked }) => {
      const row = document.querySelector('.habit-row[data-habit-id="' + id + '"]');
      return row.querySelector('input[type=checkbox]').checked !== checked && !row.querySelector('[data-hide-habit]').hidden;
    }, { id, checked });
    await dayRow.locator('[data-hide-habit]').click();
    assert.equal(await dayRow.isVisible(), false, 'The eye survives an HTMX row replacement');
    await dayRow.locator('xpath=ancestor::section').locator('[data-show-habits]').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/');
    const mobileHide = row.locator('[data-hide-habit]:visible');
    assert.equal(await mobileHide.count(), 1, 'Exactly one hide control is reachable on mobile');
    await row.locator('.habit-title').evaluate(el => {
      el.textContent = 'A long personal habit name that must leave the hide button reachable on a phone';
    });
    const buttonBounds = await mobileHide.boundingBox();
    const labelBounds = await row.locator('th').boundingBox();
    assert.ok(buttonBounds.x + buttonBounds.width <= labelBounds.x + labelBounds.width,
      'A long name must not push the mobile eye outside its clipped label');
    await mobileHide.click();
    assert.equal(await row.isVisible(), false);
    await category.locator('[data-show-habits]').click();
    assert.equal(await row.isVisible(), true);

    await page.setViewportSize({ width: 1440, height: 1000 });
    const secondCategory = page.locator('.category').nth(1);
    const secondRow = secondCategory.locator('tbody > tr[data-habit-id]').first();
    await secondRow.locator('[data-hide-habit]:visible').click();
    await row.locator('[data-hide-habit]:visible').click();
    await category.locator('[data-show-habits]').click();
    assert.equal(await secondRow.isVisible(), false, 'Restore must not reveal another category');
    await secondCategory.locator('[data-show-habits]').click();
    const allRows = category.locator('tbody > tr[data-habit-id]');
    for (const habit of await allRows.all()) await habit.locator('[data-hide-habit]:visible').click();
    assert.equal(await category.locator('tbody > tr[data-habit-id]:visible').count(), 0);
    await category.locator('[data-show-habits]').click();
    assert.equal(await category.locator('tbody > tr[data-habit-id]:visible').count(), order.length);

    await row.locator('[data-hide-habit]:visible').click();
    // SQLite may reuse an ID after deletion. A replacement row has a different creation identity.
    await row.evaluate(el => {
      el.dataset.visibilityKey = el.dataset.habitId + ':2099-01-01T00:00:00';
      el.dispatchEvent(new Event('htmx:afterSwap', { bubbles: true }));
    });
    assert.equal(await row.isVisible(), true, 'A new habit must not inherit a reused ID preference');

    // Malformed state is discarded; numeric IDs cannot inject selectors.
    await page.evaluate(() => {
      const key = 'planner:hidden-habits:' + document.querySelector('script[data-user-id]').dataset.userId;
      localStorage.setItem(key, '{broken');
    });
    await page.reload();
    assert.equal(await row.isVisible(), true);
    await category.locator('.month-scroll').evaluate(el => { el.style.marginTop = '1200px'; });
    const keyboardHide = row.locator('[data-hide-habit]:visible');
    await keyboardHide.scrollIntoViewIfNeeded();
    await keyboardHide.focus();
    await keyboardHide.press('Enter');
    const restoreBounds = await category.locator('[data-show-habits]').boundingBox();
    assert.ok(restoreBounds.y >= 0 && restoreBounds.y + restoreBounds.height <= 1000,
      'Keyboard focus on restore must be brought into view');
    await category.locator('[data-show-habits]').press('Enter');
    await category.locator('.month-scroll').evaluate(el => { el.style.marginTop = ''; });
    // A blocked storage API must leave a usable in-memory hide/restore interaction.
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => { throw new Error('Storage disabled'); };
      Storage.prototype.setItem = () => { throw new Error('Storage disabled'); };
    });
    await page.reload();
    await row.locator('[data-hide-habit]:visible').click();
    assert.equal(await row.isVisible(), false);
    await category.locator('[data-show-habits]').click();
    assert.equal(await row.isVisible(), true);
    console.log('Visibility browser smoke: passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
