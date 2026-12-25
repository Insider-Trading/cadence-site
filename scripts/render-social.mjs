// Renders the 1200 by 630 social image from the live hero markup.
// Install Playwright locally, or point PLAYWRIGHT_MODULE at its index.mjs.
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(resolve(root, 'index.html')).href);
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: `
    .skip-link,.site-header,.site-footer,main>:not(.hero),.hero-intro,.hero-actions,.hero-fine{display:none!important}
    .hero{height:630px;padding:0 56px!important;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)!important;grid-template-rows:auto!important;
      grid-template-areas:"title verse"!important;column-gap:48px!important;align-content:center!important;align-items:center}
    .hero-title{font-size:112px!important}
    .verse-card{padding:28px 30px 30px;gap:16px}
    .verse{font-size:20px;line-height:1.62}
  ` });
  if (await page.evaluate(() => document.documentElement.scrollHeight > 630)) throw new Error('Social image overflow');
  const output = resolve(root, 'assets/cadence-site-social.png');
  await page.screenshot({ path: output });
  console.log('Rendered 1200 x 630 social image from the site hero.');
} finally { await browser.close(); }
