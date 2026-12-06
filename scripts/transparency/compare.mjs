/**
 * Pure comparison logic for the Full Disclosure source check (no network, no browser).
 * The browser driver lives in check-full-disclosure.mjs.
 */

const DOCUMENT_PATTERN = /\.(pdf|docx?|xlsx?|pptx?|png|jpe?g)$/i;

/**
 * Normalize a URL so spellings of the same file compare equal: host without "www.", no
 * query or fragment, percent-decoding and Unicode NFC applied to the path.
 * Returns null for anything that is not an http(s) URL.
 */
export function normalizeUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  let path = url.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    // keep the raw path when it is not valid percent-encoding
  }
  path = path.normalize('NFC').replace(/\/+$/, '');
  return `${url.hostname.toLowerCase().replace(/^www\./, '')}${path}`;
}

export function isDocumentUrl(raw) {
  const normalized = normalizeUrl(raw);
  return normalized !== null && DOCUMENT_PATTERN.test(normalized);
}

/**
 * @param {object} input
 * @param {Array} input.reports        reports from data (public reports.json)
 * @param {Record<string, Array<{href: string, text: string}>>} input.pages
 *        every in-article link, keyed by the page URL that was visited
 * @param {Record<string, {status: number|string, contentLength: number|null}>} [input.heads]
 *        HEAD results keyed by the asset's source_url (omit when sizes were skipped)
 */
export function compareWithSource({ reports, pages, heads = {} }) {
  const currentAssets = [];
  const knownFiles = new Set();
  const knownReportPages = new Set();
  for (const report of reports) {
    knownReportPages.add(normalizeUrl(report.detail_url));
    knownReportPages.add(normalizeUrl(report.index_url));
    for (const asset of report.assets) {
      knownFiles.add(normalizeUrl(asset.source_url));
      if (asset.current) currentAssets.push({ report, asset });
    }
  }
  const visited = new Set(Object.keys(pages).map(normalizeUrl));

  const newDocuments = [];
  const newPages = [];
  const seen = new Set();
  for (const [pageUrl, links] of Object.entries(pages)) {
    for (const { href, text } of links) {
      const key = normalizeUrl(href);
      if (!key || seen.has(key)) continue;
      if (isDocumentUrl(href)) {
        if (!knownFiles.has(key) && !knownReportPages.has(key)) {
          seen.add(key);
          newDocuments.push({ page: pageUrl, title: text, url: href });
        }
      } else if (
        key.startsWith('paranaque.gov.ph/') &&
        !knownReportPages.has(key) &&
        !visited.has(key)
      ) {
        seen.add(key);
        newPages.push({ page: pageUrl, title: text, url: href });
      }
    }
  }

  const notListed = [];
  const unchecked = [];
  for (const { report, asset } of currentAssets) {
    const listing = Object.entries(pages).find(
      ([url]) => normalizeUrl(url) === normalizeUrl(report.index_url)
    );
    if (!listing) {
      unchecked.push({ report: report.title, index_url: report.index_url });
      continue;
    }
    const keys = new Set(listing[1].map(link => normalizeUrl(link.href)));
    if (
      !keys.has(normalizeUrl(asset.source_url)) &&
      !keys.has(normalizeUrl(report.detail_url))
    ) {
      notListed.push({
        report: report.title,
        index_url: report.index_url,
        url: asset.source_url,
      });
    }
  }

  const changed = [];
  const unreachable = [];
  for (const { report, asset } of currentAssets) {
    const head = heads[asset.source_url];
    if (!head) continue;
    if (head.status !== 200) {
      unreachable.push({
        report: report.title,
        url: asset.source_url,
        status: head.status,
      });
    } else if (
      head.contentLength !== null &&
      head.contentLength !== asset.size_bytes
    ) {
      changed.push({
        report: report.title,
        url: asset.source_url,
        archived_bytes: asset.size_bytes,
        site_bytes: head.contentLength,
      });
    }
  }

  const unique = list => [...new Map(list.map(i => [i.index_url, i])).values()];
  const summary = {
    newDocuments,
    newPages,
    notListed,
    changed,
    unreachable,
    unchecked: unique(unchecked),
  };
  const differences =
    newDocuments.length +
    newPages.length +
    notListed.length +
    changed.length +
    unreachable.length;
  return { ...summary, differences };
}

export function formatSummary(result, meta) {
  const lines = [
    '# Full Disclosure source check',
    '',
    `Checked: ${meta.checkedAt}`,
    `Pages visited: ${meta.pagesVisited}`,
    `Assets compared: ${meta.assetsCompared}${meta.sizesChecked ? '' : ' (sizes skipped)'}`,
    '',
  ];
  const sections = [
    [
      'New documents on the site',
      result.newDocuments,
      i => `${i.title} — ${i.url}`,
    ],
    ['New pages to review', result.newPages, i => `${i.title} — ${i.url}`],
    [
      'Archived files no longer listed',
      result.notListed,
      i => `${i.report} — ${i.url}`,
    ],
    [
      'Files whose size changed',
      result.changed,
      i =>
        `${i.report}: ${i.archived_bytes} → ${i.site_bytes} bytes — ${i.url}`,
    ],
    [
      'Files that no longer load',
      result.unreachable,
      i => `${i.report} (HTTP ${i.status}) — ${i.url}`,
    ],
    ['Listing pages not visited', result.unchecked, i => `${i.index_url}`],
  ];
  for (const [heading, items, render] of sections) {
    if (!items.length) continue;
    lines.push(
      `## ${heading}`,
      '',
      ...items.map(item => `- ${render(item)}`),
      ''
    );
  }
  if (result.differences === 0)
    lines.push('No differences: the archive is up to date.', '');
  return lines.join('\n');
}
