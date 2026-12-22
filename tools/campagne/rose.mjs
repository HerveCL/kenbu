// Photographie le dessin de rose.py en image transparente (voir rose.py).
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), p = await (await b.newContext({ viewport: { width: 516, height: 516 }, ignoreHTTPSErrors: true })).newPage();
await p.goto('file:///tmp/rose-ciel.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
const png = await p.screenshot({ omitBackground: true }), url = await p.evaluate(async d => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.9); }, png.toString('base64'));
writeFileSync(new URL('../../src/assets/campagne/rose-ciel.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64')); await b.close();
