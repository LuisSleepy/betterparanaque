#!/usr/bin/env node

/**
 * Sync Parañaque and barangay statistics from PlaceCheck (BetterGov.PH).
 *
 * Sources:
 *   - Open data (CC BY 4.0): /data/manifest.json, /data/pop2020/{psgc}.json
 *   - MCP endpoint (/mcp), tool `get_place_profile`, for the city profile
 *
 * The output file is only rewritten when the data itself changed, so a run
 * against unchanged upstream data leaves the working tree clean.
 *
 * Usage:
 *   node scripts/placecheck/sync.mjs [--summary <path>] [--dry-run]
 *
 *   --summary <path>  Write a Markdown summary of what changed (for PR bodies)
 *   --dry-run         Fetch and compare, but do not write the output file
 *
 * Exit codes: 0 = done (changed or not), 1 = error (nothing written)
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUTPUT = resolve(ROOT, 'src/data/statistics/placecheck.json');
const BARANGAYS = resolve(ROOT, 'src/data/directory/barangays.json');

const BASE = 'https://placecheck.bettergov.ph';
const CITY_PSGC = '1381000000'; // City of Parañaque
const USED_DATASETS = [
  'census2020',
  'poverty_sae',
  'bsp_rppi',
  'osm_facilities',
  'air_quality',
  'postal',
];
const PROFILE_SECTIONS = [
  'people',
  'zipCodes',
  'facilities',
  'poverty',
  'housing',
  'airQuality',
  'crime',
  'sources',
];

// PlaceCheck (PSA) barangay names that don't normalize to our slugs.
const NAME_ALIASES = {
  'b. f. homes': 'bf homes',
  'marcelo green village': 'marcelo green',
  'santo niño': 'sto niño',
};

// --- CLI ---

function parseArgs(argv) {
  const args = { summary: null, dryRun: false };
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--summary' && argv[i + 1]) {
      args.summary = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/placecheck/sync.mjs [--summary <path>] [--dry-run]'
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

// --- HTTP ---

async function request(url, init = {}, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'user-agent': 'betterparanaque-sync', ...init.headers },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        await new Promise(r => setTimeout(r, 2_000 * attempt));
      }
    }
  }
  throw lastError;
}

async function getJson(path) {
  const res = await request(`${BASE}${path}`);
  return res.json();
}

/** Call a PlaceCheck MCP tool and return its JSON result. */
async function callTool(name, args) {
  const res = await request(`${BASE}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });

  const body = await res.text();
  // Streamable HTTP may answer as JSON or as a server-sent event stream.
  const json = res.headers.get('content-type')?.includes('text/event-stream')
    ? body
        .split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trim())
        .join('')
    : body;

  const message = JSON.parse(json);
  if (message.error) {
    throw new Error(`MCP ${name} failed: ${message.error.message}`);
  }
  const text = message.result?.content?.find(c => c.type === 'text')?.text;
  if (!text || message.result.isError) {
    throw new Error(`MCP ${name} returned no usable result: ${text ?? ''}`);
  }
  return JSON.parse(text);
}

// --- Build ---

function normalizeName(name) {
  const lower = name.toLowerCase().trim();
  const aliased = NAME_ALIASES[lower] ?? lower;
  return aliased.replace(/[.\s]+/g, ' ').trim();
}

function matchBarangays(census) {
  const directory = JSON.parse(readFileSync(BARANGAYS, 'utf-8'));
  const bySlugName = new Map(
    directory.map(b => [normalizeName(b.barangay_name), b.slug])
  );

  const entries = Object.entries(census.barangays);
  const ranked = [...entries].sort(([, a], [, b]) => b.total - a.total);
  const rankOf = new Map(ranked.map(([psgc], i) => [psgc, i + 1]));

  const unmatched = [];
  const barangays = entries
    .map(([psgc, b]) => {
      const slug = bySlugName.get(normalizeName(b.name));
      if (!slug) unmatched.push(b.name);
      return {
        psgc,
        slug: slug ?? null,
        name: b.name,
        population: {
          total: b.total,
          male: b.male,
          female: b.female,
          age0to14: b.age0to14,
          age15to64: b.age15to64,
          age65plus: b.age65plus,
          medianAge: b.medianAge,
        },
        rankInCity: rankOf.get(psgc),
      };
    })
    .sort((a, b) => a.psgc.localeCompare(b.psgc));

  const matched = new Set(barangays.map(b => b.slug).filter(Boolean));
  const missing = directory.filter(b => !matched.has(b.slug)).map(b => b.slug);

  return { barangays, unmatched, missing };
}

function datasetMeta(manifest) {
  const out = {};
  for (const key of USED_DATASETS) {
    const d = manifest.datasets?.[key];
    if (!d) throw new Error(`Dataset "${key}" missing from manifest.json`);
    out[key] = {
      title: d.title ?? null,
      page: d.page ?? null,
      built: d.built ?? null,
      sha256: d.sha256 ?? null,
    };
  }
  return out;
}

// --- Diff ---

function flatten(value, prefix = '', out = {}) {
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
    }
  } else {
    out[prefix] = value;
  }
  return out;
}

function diff(before, after) {
  const a = flatten(before ?? {});
  const b = flatten(after);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const changes = [];
  for (const key of [...keys].sort()) {
    if (a[key] !== b[key]) changes.push({ key, from: a[key], to: b[key] });
  }
  return changes;
}

function fmt(v) {
  if (v === undefined) return '_(none)_';
  if (typeof v === 'number') return v.toLocaleString('en-US');
  return `\`${String(v).replace(/\|/g, '\\|')}\``;
}

function summarize(changes, data, warnings) {
  const lines = [
    '## PlaceCheck data sync',
    '',
    `Source: [PlaceCheck](${BASE}/) open data and city profile for the City of Parañaque (PSGC ${CITY_PSGC}).`,
    '',
  ];

  if (warnings.length) {
    lines.push('### Needs attention', '');
    for (const w of warnings) lines.push(`- ⚠️ ${w}`);
    lines.push('');
  }

  lines.push(`### ${changes.length} value(s) changed`, '');
  const barangayNames = new Map(data.barangays.map((b, i) => [i, b.name]));
  const LIMIT = 150;
  lines.push('| Field | Before | After |', '|---|---|---|');
  for (const c of changes.slice(0, LIMIT)) {
    const label = c.key.replace(
      /^barangays\.(\d+)\./,
      (_, i) => `barangays[${barangayNames.get(Number(i)) ?? i}].`
    );
    lines.push(`| \`${label}\` | ${fmt(c.from)} | ${fmt(c.to)} |`);
  }
  if (changes.length > LIMIT) {
    lines.push('', `…and ${changes.length - LIMIT} more.`);
  }

  lines.push(
    '',
    '### Dataset build times',
    '',
    ...Object.entries(data.meta.datasets).map(
      ([k, d]) => `- \`${k}\`: ${d.built ?? 'unknown'}`
    )
  );
  return `${lines.join('\n')}\n`;
}

// --- Main ---

async function main() {
  const args = parseArgs(process.argv);

  console.log('Fetching PlaceCheck manifest, census and city profile…');
  const [manifest, census, profile] = await Promise.all([
    getJson('/data/manifest.json'),
    getJson(`/data/pop2020/${CITY_PSGC}.json`),
    callTool('get_place_profile', { psgc: CITY_PSGC }),
  ]);

  if (census.municity?.psgc !== CITY_PSGC) {
    throw new Error('Census file is not for the City of Parañaque');
  }

  const { barangays, unmatched, missing } = matchBarangays(census);
  const warnings = [];
  if (unmatched.length) {
    warnings.push(
      `PlaceCheck barangays with no match in barangays.json: ${unmatched.join(', ')}. Add an alias in scripts/placecheck/sync.mjs.`
    );
  }
  if (missing.length) {
    warnings.push(
      `barangays.json entries not found in PlaceCheck: ${missing.join(', ')}.`
    );
  }

  const city = { psgc: CITY_PSGC, placecheckUrl: profile.placecheckUrl };
  for (const section of PROFILE_SECTIONS) {
    if (profile[section] === undefined) {
      warnings.push(`City profile has no "${section}" section this run.`);
      continue;
    }
    city[section] = profile[section];
  }
  city.place = profile.place;

  const content = { city, barangays };

  const previous = existsSync(OUTPUT)
    ? JSON.parse(readFileSync(OUTPUT, 'utf-8'))
    : null;
  const changes = diff(
    previous ? { city: previous.city, barangays: previous.barangays } : null,
    content
  );

  if (changes.length === 0) {
    console.log('No data changes. Output left as is.');
    for (const w of warnings) console.warn(`Warning: ${w}`);
    return;
  }

  const data = {
    meta: {
      source: 'PlaceCheck (BetterGov.PH)',
      sourceUrl: `${BASE}/`,
      license: 'CC BY 4.0',
      attribution:
        'Census figures: Philippine Statistics Authority (PSA), 2020 Census of Population and Housing. Converted and published by PlaceCheck (BetterGov.PH). Other figures name their own source in city.sources.',
      retrievedAt: new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Manila',
      }),
      datasets: datasetMeta(manifest),
    },
    ...content,
  };

  console.log(`${changes.length} value(s) changed.`);
  for (const w of warnings) console.warn(`Warning: ${w}`);

  if (args.summary) {
    writeFileSync(args.summary, summarize(changes, data, warnings));
    console.log(`Summary written to ${args.summary}`);
  }

  if (args.dryRun) {
    console.log('Dry run: output not written.');
    return;
  }

  const options = (await prettier.resolveConfig(OUTPUT)) ?? {};
  const formatted = await prettier.format(JSON.stringify(data), {
    ...options,
    filepath: OUTPUT,
  });
  writeFileSync(OUTPUT, formatted);
  console.log(`Wrote ${OUTPUT}`);
}

main().catch(err => {
  console.error(`PlaceCheck sync failed: ${err.message}`);
  process.exit(1);
});
