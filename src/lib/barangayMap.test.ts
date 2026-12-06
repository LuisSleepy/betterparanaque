import { describe, expect, it } from 'vitest';

import boundaries from '@/data/geo/paranaque-barangays.json';
import barangays from '@/data/directory/barangays.json';

import { MAP_HEIGHT, MAP_WIDTH, barangayShapes, project } from './barangayMap';

type Ring = number[][];

/** Ray-casting test on projected coordinates, over every part of a shape. */
function inside([x, y]: [number, number], polygons: Ring[][]): boolean {
  return polygons.some(([outer]) => {
    const pts = outer.map(project);
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        hit = !hit;
      }
    }
    return hit;
  });
}

describe('barangay map', () => {
  it('has one shape for every barangay in the directory', () => {
    expect(barangayShapes.map(b => b.slug).sort()).toEqual(
      barangays.map(b => b.slug).sort()
    );
  });

  it('fits every shape inside the viewBox', () => {
    for (const f of boundaries.features) {
      const polygons = (
        f.geometry.type === 'Polygon'
          ? [f.geometry.coordinates]
          : f.geometry.coordinates
      ) as Ring[][];
      for (const [x, y] of polygons.flat(2).map(project)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(MAP_WIDTH);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(MAP_HEIGHT);
      }
    }
  });

  it('puts each marker inside its own barangay', () => {
    for (const b of barangayShapes) {
      const f = boundaries.features.find(x => x.properties.psgc === b.psgc)!;
      const polygons = (
        f.geometry.type === 'Polygon'
          ? [f.geometry.coordinates]
          : f.geometry.coordinates
      ) as Ring[][];
      expect(inside(b.marker, polygons), b.name).toBe(true);
    }
  });
});
