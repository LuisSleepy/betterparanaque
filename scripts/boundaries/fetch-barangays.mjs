#!/usr/bin/env node

/**
 * Fetch Parañaque's barangay boundaries for the home-page barangay map.
 *
 * Source: faeldon/philippines-json-maps (MIT), high-resolution GeoJSON
 * release asset, verified against the release's SHA256SUMS. The boundaries
 * themselves are NAMRIA and PSA data, via OCHA's COD-AB (CC BY-IGO): the
 * site credits them under the map.
 *
 * Barangay boundaries rarely change, so this is run by hand, not on a
 * schedule. To move to a newer release, pass its tag:
 *
 *   node scripts/boundaries/fetch-barangays.mjs [--tag v1.1.1]
 *
 * The release zip is about 90 MB; only Parañaque's file is kept.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUTPUT = resolve(ROOT, 'src/data/geo/paranaque-barangays.json');
const PLACECHECK = resolve(ROOT, 'src/data/statistics/placecheck.json');

const REPO = 'faeldon/philippines-json-maps';
const ASSET = 'geojson-hires.zip';
const CITY_PSGC = '1381000000'; // City of Parañaque
const ENTRY = `geojson/municities/hires/bgysubmuns-municity-${CITY_PSGC}.0.1.json`;
const DECIMALS = 5; // about 1 m

const tagIndex = process.argv.indexOf('--tag');
const TAG = tagIndex > -1 ? process.argv[tagIndex + 1] : 'v1.1.1';
if (!TAG || !/^[\w.-]+$/.test(TAG)) {
  console.error('Usage: fetch-barangays.mjs [--tag <release tag>]');
  process.exit(1);
}

async function download(url) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const round = value =>
  Array.isArray(value)
    ? value.map(round)
    : Math.round(value * 10 ** DECIMALS) / 10 ** DECIMALS;

async function main() {
  const base = `https://github.com/${REPO}/releases/download/${TAG}`;

  console.log(`Downloading ${ASSET} (${TAG})…`);
  const [zip, sums] = await Promise.all([
    download(`${base}/${ASSET}`),
    download(`${base}/SHA256SUMS`).then(b => b.toString('utf8')),
  ]);

  const expected = sums
    .split('\n')
    .map(line => line.trim().split(/\s+/))
    .find(([, name]) => name === ASSET)?.[0];
  const actual = createHash('sha256').update(zip).digest('hex');
  if (!expected || expected !== actual) {
    throw new Error(`Checksum mismatch for ${ASSET}: ${actual} ≠ ${expected}`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'bgy-'));
  let source;
  try {
    const zipPath = join(dir, ASSET);
    writeFileSync(zipPath, zip);
    source = JSON.parse(
      execFileSync('unzip', ['-p', zipPath, ENTRY], {
        maxBuffer: 16 * 1024 * 1024,
      }).toString('utf8')
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // Every barangay must be one the site already knows, by PSGC.
  const known = new Map(
    JSON.parse(readFileSync(PLACECHECK, 'utf8')).barangays.map(b => [b.psgc, b])
  );
  const features = source.features
    .filter(f => f.properties.geo_level === 'Bgy')
    .map(f => {
      const psgc = String(f.properties.adm4_psgc);
      if (!known.has(psgc)) {
        throw new Error(`Unknown barangay ${psgc} (${f.properties.adm4_en})`);
      }
      return {
        type: 'Feature',
        properties: {
          psgc,
          name: f.properties.adm4_en,
        },
        geometry: {
          type: f.geometry.type,
          coordinates: round(f.geometry.coordinates),
        },
      };
    })
    .sort((a, b) => a.properties.psgc.localeCompare(b.properties.psgc));

  if (features.length !== known.size) {
    throw new Error(
      `Expected ${known.size} barangays, got ${features.length}: check the source`
    );
  }

  const manifest = JSON.parse(
    (
      await download(
        `https://raw.githubusercontent.com/${REPO}/${TAG}/latest/manifest.json`
      ).catch(() => Buffer.from('{}'))
    ).toString('utf8')
  );

  const metadata = {
    source: `${REPO} ${TAG}`,
    sourceUrl: `https://github.com/${REPO}/releases/tag/${TAG}`,
    psgcRelease: manifest.psgc ?? null,
    boundaries:
      'NAMRIA and PSA, via OCHA Philippines administrative boundaries (COD-AB)',
    license: 'CC BY-IGO 3.0',
    retrievedAt: new Date().toLocaleDateString('en-CA', {
      timeZone: 'Asia/Manila',
    }),
  };

  // One feature per line: readable diffs without a 10,000-line file.
  const lines = features.map(f => `    ${JSON.stringify(f)}`);
  const json =
    `{\n  "type": "FeatureCollection",\n` +
    `  "metadata": ${JSON.stringify(metadata, null, 2).replace(/\n/g, '\n  ')},\n` +
    `  "features": [\n${lines.join(',\n')}\n  ]\n}\n`;
  JSON.parse(json); // sanity check
  writeFileSync(OUTPUT, json);
  console.log(
    `Wrote ${features.length} barangays to ${OUTPUT} (${(json.length / 1024).toFixed(1)} KB)`
  );
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
