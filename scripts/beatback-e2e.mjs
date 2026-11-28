// Com npm run dev aberto, execute NODE_PATH=<pasta com playwright> node scripts/beatback-e2e.mjs [--perf] [--lang=en|es].
// As capturas e o relatório ficam em um diretório temporário anunciado no início.
import { createRequire } from 'node:module';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

// Com --lang=en ou --lang=es, confere a versão traduzida.
const lang = process.argv.find(arg => arg.startsWith('--lang='))?.slice(7) ?? '';
const screens = [[360, 740], [390, 844], [430, 932], [1440, 900]];
const delays = [80, 250, 450, 650, 900, 1400];

function inspectScene() {
  const scene = document.querySelector('.sc:not([inert])');
  const frame = scene.getBoundingClientRect();
  const chrome = document.querySelector('.bb .chrome').getBoundingClientRect();
  const issues = new Set();
  const lines = [];
  const canvas = document.createElement('canvas').getContext('2d');
  const nodes = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const parent = node.parentElement;
    if (!node.textContent.trim() || parent.closest('svg, .sr-only, [aria-hidden="true"], [inert], .tl:not(.on), .ln:not(.on), .gdivs:not(.on), .ppage:not(.on)') ||
        !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const style = getComputedStyle(parent);
    canvas.font = style.font || style.fontSize + ' ' + style.fontFamily;
    const metrics = canvas.measureText(node.textContent.trim());
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      if (!box.width || !box.height) continue;
      // O retângulo do Range inclui ascendente e descendente da fonte, mesmo sem tinta.
      const baseline = box.top + (box.height - metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2 + metrics.fontBoundingBoxAscent;
      const rect = { left: box.left, right: box.right, top: baseline - metrics.actualBoundingBoxAscent, bottom: baseline + metrics.actualBoundingBoxDescent };
      const label = node.textContent.trim();
      if (rect.left < frame.left - 1 || rect.right > frame.right + 1 || rect.bottom > frame.bottom + 1 || rect.top < frame.top - 1) issues.add('fora da moldura: ' + label);
      if (rect.top < chrome.bottom && rect.bottom > chrome.top) issues.add('sobre o topo: ' + label);
      for (const line of lines) {
        if (line.node === node || (parent.closest('.op-logo') && parent.closest('.op-logo') === line.node.parentElement.closest('.op-logo'))) continue;
        if (Math.min(rect.right, line.right) - Math.max(rect.left, line.left) > 2 &&
            Math.min(rect.bottom, line.bottom) - Math.max(rect.top, line.top) > 2) issues.add('textos: ' + line.label + ' / ' + label);
      }
      lines.push({ ...rect, label, node });
      const x = (rect.left + rect.right) / 2;
      const y = (rect.top + rect.bottom) / 2;
      // Uma aba de pôster transparente continua na pilha de hit-test do navegador.
      const graphic = document.elementsFromPoint(x, y).find(el =>
        el.closest('.sc') === scene && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
      if (graphic && graphic.matches('svg :is(path, circle, rect, polygon, image, text), img, canvas') && !parent.contains(graphic)) issues.add('grafismo sobre texto: ' + label);
    }
  }
  // Rótulos pequenos precisam caber no próprio selo, além de caber na tela.
  for (const badge of scene.querySelectorAll('.op-stk, .stamp.round, .selo')) {
    if (!badge.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const transform = badge.style.transform;
    badge.style.transform = 'none';
    const bounds = badge.getBoundingClientRect();
    for (const label of badge.querySelectorAll('b, span')) {
      if (!label.textContent.trim() || label.querySelector('svg')) continue;
      const range = document.createRange();
      range.selectNodeContents(label);
      const rect = range.getBoundingClientRect();
      if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 ||
          rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1) {
        issues.add('fora do selo: ' + label.textContent.trim());
      }
    }
    badge.style.transform = transform;
  }
  for (const folder of scene.querySelectorAll('.gdivs.on .gdv')) {
    const label = folder.querySelector('.in b');
    const nextTab = folder.nextElementSibling?.querySelector('.tab');
    if (nextTab && label.getBoundingClientRect().bottom > nextTab.getBoundingClientRect().top) {
      issues.add('gênero coberto pela pasta seguinte: ' + label.textContent);
    }
  }
  if (scene.dataset.scene === 'cult') {
    const ring = scene.querySelector('.gf.g2.on');
    if (ring && ring.getBoundingClientRect().top < chrome.bottom) {
      issues.add('texto circular do selo sobre o topo');
    }
  }
  return [...issues];
}

async function openLab(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, locale: lang || 'pt-BR' });
  await page.goto('http://localhost:3000' + (lang ? '/' + lang : '') + '/beatback/lab');
  await page.waitForFunction(() => Boolean(window.__bb));
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important }' });
  await page.evaluate(() => document.fonts.ready.then(() => window.__bb.pause(true)));
  return page;
}

async function layout(browser, dir, route, width, height) {
  const page = await openLab(browser, width, height);
  const findings = [];
  try {
    const frame = await page.locator('.bb .phone').boundingBox();
    assert.ok(frame && frame.x >= 0 && frame.y >= 0 && frame.x + frame.width <= width + 1 && frame.y + frame.height <= height + 1);
    if (width >= 600) assert.ok(Math.abs(frame.width / frame.height - 9 / 16) < 0.001);
    else assert.ok(Math.abs(frame.width - width) < 1 && Math.abs(frame.height - height) < 1);
    for (const [index, step] of route.entries()) {
      if (index) {
        const start = await page.evaluate(i => {
          window.__bb.pause(false);
          window.__bb.go(i);
          return performance.now();
        }, index);
        for (const delay of delays) {
          await page.evaluate(({ start, delay }) => new Promise(resolve => setTimeout(resolve, Math.max(0, start + delay - performance.now()))), { start, delay });
          await page.screenshot({ path: path.join(dir, width + '-' + step.id + '-' + delay + '.jpg'), type: 'jpeg', quality: 65 });
        }
        await page.waitForFunction(id => !document.querySelector('.fx').childElementCount &&
          [...document.querySelectorAll('.sc')].every(el => el.dataset.scene === id || getComputedStyle(el).visibility === 'hidden'), step.id);
      }
      await page.evaluate(() => window.__bb.pause(true));
      assert.equal(await page.locator('.sc:not([inert])').getAttribute('data-scene'), step.id);
      for (let beat = 0; beat < step.dur.length; beat++) {
        await page.evaluate(async k => {
          window.__bb.applyBeat(k);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          for (const a of document.querySelector('.sc:not([inert])').getAnimations({ subtree: true })) {
            if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
          }
        }, beat);
        const issues = await page.evaluate(inspectScene);
        if (issues.length) findings.push({ scene: step.id, beat, issues });
      }
    }
    return { width, height, findings };
  } finally { await page.close(); }
}

async function performanceRun(browser, route) {
  const page = await openLab(browser, 390, 844);
  try {
    await page.bringToFront();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const results = [];
    for (let i = 1; i < route.length; i++) {
      await page.evaluate(k => window.__bb.applyBeat(k), route[i - 1].dur.length - 1);
      await page.waitForTimeout(1800);
      const intervals = await page.evaluate(index => new Promise((resolve, reject) => {
        const samples = [];
        requestAnimationFrame(start => {
          const outgoing = document.querySelector('.sc:not([inert])');
          let last = start;
          window.__bb.pause(false);
          window.__bb.go(index);
          function measure(now) {
            if (document.hidden) return reject(new Error('Página escondida durante a medida'));
            samples.push(now - last);
            last = now;
            if (now - start > 4000) return reject(new Error('Transição não terminou'));
            if (outgoing.isConnected || document.querySelector('.fx').childElementCount || samples.length === 1) requestAnimationFrame(measure);
            else {
              window.__bb.pause(true);
              resolve(samples);
            }
          }
          requestAnimationFrame(measure);
        });
      }), i);
      results.push({ from: route[i - 1].id, to: route[i].id, frames: intervals.length, over34: intervals.filter(ms => ms > 34).length, spikes: intervals.map((ms, k) => ms > 34 ? k + ':' + Math.round(ms) : '').filter(Boolean).join(' '), maxMs: Math.round(Math.max(...intervals)) });
    }
    return results;
  } finally { await page.close(); }
}

async function main() {
  const { STORY_ROUTE } = require('../src/lib/beatback/story-route.ts');
  const dir = await mkdtemp(path.join(tmpdir(), 'beatback-e2e-'));
  console.log(dir);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    const layouts = [];
    // Com --perf, pula a conferência de layout e mede só o desempenho.
    for (const [width, height] of process.argv.includes('--perf') ? [] : screens) {
      const result = await layout(browser, dir, STORY_ROUTE, width, height);
      layouts.push(result);
      await writeFile(path.join(dir, width + '.json'), JSON.stringify(result, null, 2));
      console.log(width, result.findings.length, 'tempos com alertas');
    }
    const perf = await performanceRun(browser, STORY_ROUTE);
    await writeFile(path.join(dir, 'cpu.json'), JSON.stringify(perf, null, 2));
    console.table(perf);
    if (perf.some(row => row.over34 > 2) || layouts.some(result => result.findings.length)) process.exitCode = 1;
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
