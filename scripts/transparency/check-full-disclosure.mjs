#!/usr/bin/env node

/**
 * Read-only check of the city's Full Disclosure pages against the data in
 * src/data/transparency/full-disclosure/reports.json.
 *
 * It reports new documents and pages, archived files that are no longer listed, files whose
 * size changed, and files that no longer load. It downloads nothing and writes nothing
 * except the optional summary files.
 *
 * Cloudflare guards paranaque.gov.ph. This script never solves or bypasses that check: it
 * attaches to a Chrome you started yourself and cleared by hand, and stops if the check
 * appears again. Setup (once per session):
 *
 *   open -na "Google Chrome" --args \
 *     --remote-debugging-address=127.0.0.1 --remote-debugging-port=9222 \
 *     --user-data-dir="$HOME/.betterparanaque-chrome" \
 *     https://paranaque.gov.ph/full-disclosure-report-2026/
 *   # complete the verification yourself, keep Chrome open, then:
 *   npm run transparency:check
 *
 * Usage: node scripts/transparency/check-full-disclosure.mjs
 *          [--cdp-url http://127.0.0.1:9222] [--data <reports.json>]
 *          [--summary <file.md>] [--json <file.json>] [--skip-sizes]
 *
 * Exit codes: 0 = up to date, 1 = differences found, 2 = blocked or failed
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { compareWithSource, formatSummary, normalizeUrl } from './compare.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ALLOWED_HOSTS = new Set(['paranaque.gov.ph', 'www.paranaque.gov.ph']);
// Yearly pages are also discovered from the data; these seeds catch a brand-new year.
const SEED_PAGES = [
  'https://paranaque.gov.ph/full-disclosure-report-2026/',
  'https://paranaque.gov.ph/full-disclosure-2025-2/',
  'https://paranaque.gov.ph/full-disclosure-2024/',
  'https://paranaque.gov.ph/paranaque-budget-yearly/',
  'https://paranaque.gov.ph/public-private-partnership/',
];
const PAGE_DELAY_MS = [10_000, 20_000];
const HEAD_DELAY_MS = [1_500, 3_000];
const CHALLENGE_WAIT_MS = 30_000;
const ARTICLE_LINKS = 'article a[href], main a[href], .entry-content a[href]';

function parseArgs(argv) {
  const args = {
    cdpUrl: 'http://127.0.0.1:9222',
    data: resolve(ROOT, 'src/data/transparency/full-disclosure/reports.json'),
    summary: null,
    json: null,
    skipSizes: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--skip-sizes') args.skipSizes = true;
    else if (flag === '--cdp-url') args.cdpUrl = argv[++i];
    else if (flag === '--data') args.data = resolve(argv[++i]);
    else if (flag === '--summary') args.summary = resolve(argv[++i]);
    else if (flag === '--json') args.json = resolve(argv[++i]);
    else throw new Error(`Unknown option: ${flag}`);
  }
  const host = new URL(args.cdpUrl).hostname;
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(host)) {
    throw new Error('The debugging port must stay on loopback (127.0.0.1).');
  }
  return args;
}

const sleep = ms => new Promise(done => setTimeout(done, ms));
const pause = ([min, max]) => sleep(min + Math.random() * (max - min));

function assertAllowed(url) {
  if (!ALLOWED_HOSTS.has(new URL(url).hostname)) {
    throw new Error(`Refusing to visit a host that is not allowed: ${url}`);
  }
}

async function settle(page) {
  const deadline = Date.now() + CHALLENGE_WAIT_MS;
  while (Date.now() < deadline) {
    if (!/just a moment|attention required/i.test(await page.title())) break;
    await page.waitForTimeout(2000);
  }
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);
  if (/just a moment|attention required/i.test(await page.title())) {
    const error = new Error(
      'Cloudflare is asking for verification. Complete it yourself in the debugging Chrome, then rerun.'
    );
    error.blocked = true;
    throw error;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { reports } = JSON.parse(readFileSync(args.data, 'utf8'));
  const browser = await chromium.connectOverCDP(args.cdpUrl);
  try {
    const context = browser.contexts()[0];
    const page =
      context
        .pages()
        .find(p => p.url().startsWith('https://paranaque.gov.ph')) ??
      (await context.newPage());

    const queue = [
      ...new Set([...reports.map(r => r.index_url), ...SEED_PAGES]),
    ];
    const visited = new Set();
    const pages = {};
    while (queue.length) {
      const url = queue.shift();
      const key = normalizeUrl(url);
      if (visited.has(key)) continue;
      visited.add(key);
      assertAllowed(url);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await settle(page);
      pages[url] = await page.$$eval(ARTICLE_LINKS, els =>
        els.map(e => ({ href: e.href, text: e.innerText.trim().slice(0, 120) }))
      );
      // Follow other yearly disclosure pages so a new year is noticed.
      const all = await page.$$eval('a[href]', els => els.map(e => e.href));
      for (const href of all) {
        const match =
          /^https:\/\/(www\.)?paranaque\.gov\.ph\/full-disclosure[^/]*\/?$/.exec(
            href
          );
        if (match && !visited.has(normalizeUrl(href)) && !queue.includes(href))
          queue.push(href);
      }
      console.log(`visited ${url}`);
      if (queue.length) await pause(PAGE_DELAY_MS);
    }

    const heads = {};
    const current = reports.flatMap(r => r.assets.filter(a => a.current));
    if (!args.skipSizes) {
      for (const asset of current) {
        assertAllowed(asset.source_url);
        heads[asset.source_url] = await page.evaluate(async url => {
          try {
            const response = await fetch(url, { method: 'HEAD' });
            const length = response.headers.get('content-length');
            return {
              status: response.status,
              contentLength: length ? Number(length) : null,
            };
          } catch (error) {
            return {
              status: `error: ${String(error).slice(0, 80)}`,
              contentLength: null,
            };
          }
        }, asset.source_url);
        await pause(HEAD_DELAY_MS);
      }
    }

    const result = compareWithSource({ reports, pages, heads });
    const text = formatSummary(result, {
      checkedAt: new Date().toISOString(),
      pagesVisited: Object.keys(pages).length,
      assetsCompared: current.length,
      sizesChecked: !args.skipSizes,
    });
    console.log(`\n${text}`);
    if (args.summary) writeFileSync(args.summary, text);
    if (args.json)
      writeFileSync(args.json, `${JSON.stringify(result, null, 2)}\n`);
    process.exitCode = result.differences === 0 ? 0 : 1;
  } finally {
    // For a CDP connection this only disconnects; the Chrome you started stays open.
    await browser.close().catch(() => {});
  }
}

main().catch(error => {
  console.error(
    error.blocked ? error.message : `Check failed safely: ${error.message}`
  );
  process.exitCode = 2;
});
