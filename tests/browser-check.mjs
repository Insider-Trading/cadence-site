import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Install Playwright locally, or point PLAYWRIGHT_MODULE at its index.mjs.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, '.superpowers/qa');
await mkdir(output, { recursive: true });
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!target.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('Outside site');
    res.setHeader('Content-Type', types[extname(target)] || 'application/octet-stream');
    res.end(await readFile(target));
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'chrome', headless: true });

const noOverflow = async (page, label) =>
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, label + ': horizontal overflow');

try {
  const sizes = [[1440, 1000], [820, 1000], [390, 844], [360, 800], [320, 700], [844, 390]];
  for (const [width, height] of sizes) {
    const label = `${width}x${height}`;
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.url().startsWith(url) && r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const videoRequests = [];
    page.on('request', r => { if (r.url().endsWith('.mp4')) videoRequests.push(r.url()); });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await noOverflow(page, label);
    assert.equal(await page.locator('#hero-verse mark').count(), 19);
    assert.equal(await page.locator('#hero-verse p').count(), 4);
    const phone = width < 768;
    assert.equal(await page.locator('.hero-actions [data-download="windows"]').isVisible(), !phone, label + ': Windows hero button');
    assert.equal(await page.locator('.hero-actions [data-download="android"]').isVisible(), phone, label + ': Android hero button');

    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    if (phone) {
      assert.equal(await page.locator('#site-nav').isVisible(), false, label + ': nav starts closed');
      await menu.click();
      assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      assert.ok(await page.locator('#site-nav').isVisible());
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.ok(await menu.evaluate(el => el === document.activeElement), label + ': focus returns to Menu');
      await menu.click();
      await page.getByRole('link', { name: 'Help', exact: true }).click();
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    } else {
      assert.equal(await menu.isVisible(), false);
      assert.ok(await page.getByRole('link', { name: 'Features', exact: true }).isVisible());
    }

    await page.goto(url + '/#drive-guide');
    assert.equal(await page.locator('#drive-guide').getAttribute('open'), '');
    await page.goto(url);
    await page.keyboard.press('Tab');
    assert.equal((await page.locator(':focus').textContent()).trim(), 'Skip to content');
    await page.keyboard.press('Enter');

    const shortTargets = await page.locator('a, button, summary').evaluateAll(nodes => nodes
      .filter(n => n.getClientRects().length && !n.classList.contains('skip-link'))
      .filter(n => { const r = n.getBoundingClientRect(); return r.height < 43.9 || r.width < 43.9; })
      .map(n => ({ text: n.textContent.trim(), ...n.getBoundingClientRect().toJSON() })));
    assert.deepEqual(shortTargets, [], label + ': touch targets');

    // Lazy images only load near the viewport, so bring each one into view first.
    for (const img of await page.locator('img').all()) {
      if (!await img.isVisible()) continue;
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el => el.decode());
      assert.ok(await img.evaluate(el => el.naturalWidth > 0), label + ': image loaded');
    }
    await noOverflow(page, label + ' after scrolling');
    // Scrolling an image into view must not shift a color section sideways.
    assert.deepEqual(await page.locator('.field').evaluateAll(els => els.map(e => e.scrollLeft).filter(Boolean)), [], label + ': field scroll');

    await page.locator('[data-takes]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-takes]').dataset.wave === 'play');
    await page.locator('[data-film]').scrollIntoViewIfNeeded();
    assert.deepEqual(videoRequests, [], label + ': the video loads only when played');
    assert.ok(await page.getByRole('button', { name: 'Play video', exact: true }).isVisible(), label + ': Play button');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: resolve(output, `site-${label}.png`), fullPage: true });
    assert.deepEqual(errors, []);
    console.log(label + ': layout, navigation, keyboard, touch targets, images PASS');
    await page.close();
  }

  // Pressing Play with the keyboard plays the file, hands over to the browser's controls and keeps focus.
  const watch = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await watch.goto(url);
  const requested = watch.waitForRequest(r => r.url().endsWith('.mp4'));
  await watch.locator('[data-film-play]').focus();
  await watch.keyboard.down('Enter');
  await requested;
  await watch.waitForFunction(() => document.querySelector('[data-film] video').currentTime > .5);
  // A held key repeats after focus has moved, and must not pause the video.
  await watch.keyboard.down('Enter');
  await watch.keyboard.up('Enter');
  assert.deepEqual(await watch.locator('[data-film] video').evaluate(el => [el.paused, el.controls, el.error]), [false, true, null]);
  assert.equal(await watch.locator('[data-film-play]').isVisible(), false);
  assert.ok(await watch.locator('[data-film] video').evaluate(el => el === document.activeElement), 'focus moves to the video');
  await watch.close();

  const broken = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await broken.route('**/*.mp4', route => route.abort());
  await broken.goto(url);
  await broken.getByRole('button', { name: 'Play video', exact: true }).click();
  await broken.getByRole('link', { name: 'Open the video file', exact: true }).waitFor();
  await noOverflow(broken, 'Video failed');
  console.log('Video: plays on Play, keeps focus, and offers the file if it fails PASS');
  await broken.close();

  const reduced = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await reduced.goto(url);
  assert.equal(await reduced.locator('.verse mark').first().evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal(await reduced.locator('.paint').evaluate(el => getComputedStyle(el, '::before').animationName), 'none');
  assert.equal(await reduced.locator('[data-takes]').getAttribute('data-wave'), null);
  assert.equal(await reduced.locator('.take-final .wave i').first().evaluate(el => getComputedStyle(el).transform), 'none');
  console.log('Reduced motion: nothing moves and the waveform shows at full height PASS');
  await reduced.close();

  const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  await plain.goto(url);
  for (const name of ['Features', 'New in 1.10', 'Help', 'Download']) {
    assert.ok(await plain.getByRole('link', { name, exact: true }).isVisible(), 'no-JS nav: ' + name);
  }
  assert.equal(await plain.getByRole('button', { name: 'Menu', exact: true }).isVisible(), false);
  assert.equal(await plain.locator('#hero-verse mark').count(), 19);
  assert.ok(await plain.locator('[data-film] video').evaluate(el => el.controls), 'no-JS video controls');
  assert.equal(await plain.locator('[data-film-play]').isVisible(), false);
  await noOverflow(plain, 'JavaScript disabled');
  await plain.locator('#drive-guide summary').click();
  assert.equal(await plain.locator('#drive-guide').getAttribute('open'), '');
  assert.equal(await plain.locator('.take-final .wave i').first().evaluate(el => getComputedStyle(el).transform), 'none');
  console.log('JavaScript disabled: navigation, verse, answers and layout PASS');
  await plain.close();
} finally { await browser.close(); server.close(); }
