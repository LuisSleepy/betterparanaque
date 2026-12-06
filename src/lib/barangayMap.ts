/**
 * Barangay shapes for the home-page map: src/data/geo/paranaque-barangays.json
 * (refreshed by scripts/boundaries/fetch-barangays.mjs) projected to SVG
 * paths, joined to the directory and to PlaceCheck census figures by PSGC.
 */
import boundaries from '@/data/geo/paranaque-barangays.json';
import barangays from '@/data/directory/barangays.json';

import { BarangayStats, barangayStats } from '@/lib/placecheck';
import { toTitleCase } from '@/lib/stringUtils';

type Ring = number[][];

export interface BarangayShape {
  psgc: string;
  slug: string;
  name: string;
  district: string | null;
  stats: BarangayStats;
  /** SVG path in the map's viewBox */
  path: string;
  /** A point for the marker, inside the barangay's largest part */
  marker: [number, number];
}

/** Width of the map's viewBox; the height follows the city's shape. */
export const MAP_WIDTH = 1000;
const PADDING = 12;

type Geometry =
  | { type: 'Polygon'; coordinates: Ring[] }
  | { type: 'MultiPolygon'; coordinates: Ring[][] };

const polygonsOf = (g: Geometry): Ring[][] =>
  g.type === 'Polygon' ? [g.coordinates] : g.coordinates;

const features = boundaries.features as unknown as {
  properties: { psgc: string; name: string };
  geometry: Geometry;
}[];

// Equirectangular projection, scaled by cos(latitude) at the city's middle:
// over 15 km the distortion is far below a pixel.
const allPoints = features.flatMap(f => polygonsOf(f.geometry).flat(2));
const lons = allPoints.map(p => p[0]);
const lats = allPoints.map(p => p[1]);
const minLon = Math.min(...lons);
const maxLon = Math.max(...lons);
const minLat = Math.min(...lats);
const maxLat = Math.max(...lats);
const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
const scale = (MAP_WIDTH - PADDING * 2) / ((maxLon - minLon) * kx);

export const MAP_HEIGHT = Math.ceil((maxLat - minLat) * scale + PADDING * 2);

export function project([lon, lat]: number[]): [number, number] {
  return [
    Math.round(((lon - minLon) * kx * scale + PADDING) * 10) / 10,
    Math.round(((maxLat - lat) * scale + PADDING) * 10) / 10,
  ];
}

const ringPath = (ring: Ring) =>
  `M${ring.map(p => project(p).join(',')).join('L')}Z`;

/** Signed area and centroid of a projected ring (shoelace formula). */
function ringCentroid(ring: Ring): { area: number; x: number; y: number } {
  const pts = ring.map(project);
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const cross = x0 * y1 - x1 * y0;
    a += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  return { area: a / 2, x: cx / (3 * a), y: cy / (3 * a) };
}

/** Ray-casting point-in-polygon test, on projected coordinates. */
function insideRing([x, y]: [number, number], ring: Ring): boolean {
  const pts = ring.map(project);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * The centroid of the largest part, or, for a crescent-shaped barangay whose
 * centroid falls outside it, the middle of the widest horizontal run through
 * that part.
 */
function markerPoint(geometry: Geometry): [number, number] {
  const outer = polygonsOf(geometry)
    .map(poly => poly[0])
    .map(ring => ({ ring, ...ringCentroid(ring) }))
    .sort((a, b) => Math.abs(b.area) - Math.abs(a.area))[0];
  const centroid: [number, number] = [outer.x, outer.y];
  if (insideRing(centroid, outer.ring)) {
    return [Math.round(outer.x), Math.round(outer.y)];
  }

  const pts = outer.ring.map(project);
  const ys = pts.map(p => p[1]);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  let best: [number, number] = centroid;
  let bestWidth = -1;
  for (let k = 1; k < 20; k++) {
    const y = top + ((bottom - top) * k) / 20;
    const xs: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      if (y0 > y !== y1 > y) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1] - xs[i] > bestWidth) {
        bestWidth = xs[i + 1] - xs[i];
        best = [(xs[i] + xs[i + 1]) / 2, y];
      }
    }
  }
  return [Math.round(best[0]), Math.round(best[1])];
}

const directoryBySlug = new Map(barangays.map(b => [b.slug, b]));
const statsByPsgc = new Map(barangayStats.map(b => [b.psgc, b]));

export const barangayShapes: BarangayShape[] = features.flatMap(f => {
  const stats = statsByPsgc.get(f.properties.psgc);
  const entry = stats?.slug ? directoryBySlug.get(stats.slug) : undefined;
  if (!stats?.slug || !entry) return [];
  return [
    {
      psgc: f.properties.psgc,
      slug: stats.slug,
      name: toTitleCase(entry.barangay_name),
      district: entry.district ?? null,
      stats,
      path: polygonsOf(f.geometry)
        .map(poly => poly.map(ringPath).join(''))
        .join(''),
      marker: markerPoint(f.geometry),
    },
  ];
});

export const boundaryMeta = boundaries.metadata;
