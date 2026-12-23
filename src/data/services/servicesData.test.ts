import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import departments from '@/data/directory/departments.json';
import mergedServices from '@/data/citizens-charter/merged-services.json';
import type { Service } from '@/types/servicesTypes';

// Text that only the upstream Los Baños template would carry.
const LOS_BANOS = /los\s?ba(ñ|n)os|losbanos|batong malake|mayondon|timugan/i;

// src/data/websites.json is a national directory of government websites; a
// few national agencies really are located in Los Baños, so it is exempt.
const EXEMPT = new Set(['websites.json']);

function jsonFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return jsonFiles(path);
    return name.endsWith('.json') && !EXEMPT.has(name) ? [path] : [];
  });
}

const services = mergedServices as Service[];
const departmentSlugs = new Set(departments.map(d => d.slug));

describe('services data', () => {
  it('links every service to a Parañaque department', () => {
    for (const service of services) {
      const slugs = [service.officeSlug ?? []].flat();
      expect(slugs.length, service.slug).toBeGreaterThan(0);
      for (const slug of slugs) {
        expect(departmentSlugs.has(slug), `${service.slug} → ${slug}`).toBe(
          true
        );
      }
    }
  });
});

describe('no Los Baños data', () => {
  const dataDir = join(process.cwd(), 'src', 'data');

  it.each(jsonFiles(dataDir).map(path => [relative(dataDir, path), path]))(
    '%s has no Los Baños text',
    (_name, path) => {
      const match = readFileSync(path, 'utf8').match(LOS_BANOS);
      expect(match?.[0]).toBeUndefined();
    }
  );
});
