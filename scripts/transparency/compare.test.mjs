import { describe, expect, it } from 'vitest';
import {
  compareWithSource,
  formatSummary,
  isDocumentUrl,
  normalizeUrl,
} from './compare.mjs';

const INDEX = 'https://paranaque.gov.ph/full-disclosure-2024/';
const FILE =
  'https://paranaque.gov.ph/wp-content/uploads/2024/05/Q1%20%E2%80%93%20Report.pdf';

const reports = [
  {
    title: 'Q1 Report',
    index_url: INDEX,
    detail_url: FILE,
    assets: [{ source_url: FILE, current: true, size_bytes: 100 }],
  },
];
const linksOf = (...hrefs) => hrefs.map(href => ({ href, text: 'link' }));

describe('normalizeUrl', () => {
  it('treats encoded and decoded spellings of the same file as equal', () => {
    const decoded =
      'https://www.paranaque.gov.ph/wp-content/uploads/2024/05/Q1 – Report.pdf?x=1#y';
    expect(normalizeUrl(decoded)).toBe(normalizeUrl(FILE));
  });
  it('rejects non-http URLs', () => {
    expect(normalizeUrl('mailto:a@b.c')).toBeNull();
    expect(isDocumentUrl('https://paranaque.gov.ph/page/')).toBe(false);
    expect(isDocumentUrl(FILE)).toBe(true);
  });
});

describe('compareWithSource', () => {
  it('reports nothing when the site matches the data', () => {
    const result = compareWithSource({
      reports,
      pages: { [INDEX]: linksOf(FILE) },
      heads: { [FILE]: { status: 200, contentLength: 100 } },
    });
    expect(result.differences).toBe(0);
  });

  it('finds a new document and a new page', () => {
    const result = compareWithSource({
      reports,
      pages: {
        [INDEX]: linksOf(
          FILE,
          'https://paranaque.gov.ph/wp-content/uploads/2024/08/Q2.pdf',
          'https://paranaque.gov.ph/full-disclosure-2027/'
        ),
      },
    });
    expect(result.newDocuments.map(d => d.url)).toEqual([
      'https://paranaque.gov.ph/wp-content/uploads/2024/08/Q2.pdf',
    ]);
    expect(result.newPages).toHaveLength(1);
  });

  it('finds an archived file that is no longer listed', () => {
    const result = compareWithSource({
      reports,
      pages: { [INDEX]: linksOf() },
    });
    expect(result.notListed).toHaveLength(1);
  });

  it('flags a changed size and an unreachable file', () => {
    const changed = compareWithSource({
      reports,
      pages: { [INDEX]: linksOf(FILE) },
      heads: { [FILE]: { status: 200, contentLength: 101 } },
    });
    expect(changed.changed).toHaveLength(1);
    const gone = compareWithSource({
      reports,
      pages: { [INDEX]: linksOf(FILE) },
      heads: { [FILE]: { status: 404, contentLength: null } },
    });
    expect(gone.unreachable).toHaveLength(1);
  });

  it('does not claim a file is missing when its listing page was not visited', () => {
    const result = compareWithSource({ reports, pages: {} });
    expect(result.notListed).toHaveLength(0);
    expect(result.unchecked).toHaveLength(1);
    expect(
      formatSummary(result, {
        checkedAt: 'now',
        pagesVisited: 0,
        assetsCompared: 1,
        sizesChecked: false,
      })
    ).toContain('Listing pages not visited');
  });
});
