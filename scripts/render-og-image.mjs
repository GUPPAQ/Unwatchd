// Renders scripts/og-image.html to /og-image.png (1200×630), the link preview image.
// Needs Playwright: npx playwright install chromium (once), then node scripts/render-og-image.mjs
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(root, 'scripts/og-image.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(root, 'og-image.png') });
await browser.close();
console.log('Wrote og-image.png');
