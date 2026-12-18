// 추출 PNG 해상도 E2E 테스트 — 빌드 결과(vite preview)를 실제 브라우저로 열어 확인
// 실행: npm run build && npm run test:e2e
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4179;
const URL = `http://localhost:${PORT}/`;
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '✔' : '✘'} ${msg}`); if (!ok) failed++; };

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
const stop = () => server.kill();
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(URL)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await page.locator('.set-card').first().locator('button.big').click();
  await page.waitForFunction(() => document.querySelectorAll('.chip[data-slide-idx]').length > 0);

  const n = await page.evaluate(() => document.querySelectorAll('.chip[data-slide-idx]').length);
  check(n === 5, `기본 5장으로 시작 (${n}장)`);
  for (let i = 0; i < n; i++) {
    const s = await page.evaluate((i) => window.__soblue.exportSlide(i, 1), i);
    check(s.width === 1080 && s.height === 1350, `${i + 1}장 PNG 1x = ${s.width}×${s.height}`);
  }
  const s2 = await page.evaluate(() => window.__soblue.exportSlide(0, 2));
  check(s2.width === 2160 && s2.height === 2700, `1장 PNG 2x = ${s2.width}×${s2.height}`);
  const z = await page.evaluate(() => window.__soblue.zipCount(1));
  check(z.names.length === 5, `ZIP 파일 수 ${z.names.length}`);
  check(z.names.every((nm, i) => nm.endsWith(`_0${i + 1}.png`)), `ZIP 파일명 ${z.names.join(', ')}`);
  check(z.sizes.every((s) => s.width === 1080 && s.height === 1350), 'ZIP 안 PNG 모두 1080×1350');
  check(errors.length === 0, `페이지 오류 없음 ${errors.join(' / ')}`);
  await browser.close();
} finally {
  stop();
}
console.log(failed ? `\n실패 ${failed}건` : '\n모두 통과');
process.exit(failed ? 1 : 0);
