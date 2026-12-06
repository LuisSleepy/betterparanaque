import { describe, expect, it } from 'vitest';

import barangays from '@/data/directory/barangays.json';

import {
  barangayStats,
  cityPopulation,
  getBarangayStats,
  ordinal,
  pct,
  pctLabel,
} from './placecheck';

describe('placecheck helpers', () => {
  it('formats ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 16, 21, 22].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '16th',
      '21st',
      '22nd',
    ]);
  });

  it('computes one-decimal percentages', () => {
    expect(pct(1720, 33850)).toBe(5.1);
    expect(pct(1, 0)).toBe(0);
    expect(pctLabel(34771, 689992)).toBe('5.0%');
  });
});

describe('placecheck data', () => {
  it('links every directory barangay to census figures', () => {
    for (const b of barangays) {
      expect(getBarangayStats(b.slug), b.slug).toBeDefined();
    }
  });

  it('adds barangay totals up to the city total', () => {
    const sum = barangayStats.reduce((n, b) => n + b.population.total, 0);
    expect(sum).toBe(cityPopulation.total);
    expect(barangayStats).toHaveLength(cityPopulation.barangays);
  });
});
