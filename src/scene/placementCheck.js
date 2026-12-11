import { getCoastX, getTerrainHeight } from './terrain.js';
import { REAL_ROUTES } from '../data/realRoutes.js';
import { PLACES } from '../data/bhavnagarData.js';

export const BYPASS_ZONES = [
  ...PLACES.filter(
    (p) => p.kind === 'taluka' || p.id === 'bhavnagar-city' || p.id === 'palitana'
  ).map((p) => ({
    x: p.x,
    z: p.z,
    r: p.id === 'bhavnagar-city' ? 27.5 : p.id === 'palitana' ? 18.5 : 15.0,
  })),
  // Also deflect roads around Bortalav Lake & Shetrunji Dam Reservoir
  { x: 84, z: -54.6, r: 12.5 },
  { x: -50.4, z: 75.6, r: 11.5 },
];

export function deflectAroundTowns(x, z) {
  let px = x;
  let pz = z;
  for (const zone of BYPASS_ZONES) {
    const dx = px - zone.x;
    const dz = pz - zone.z;
    const dist = Math.hypot(dx, dz);
    const softR = zone.r + 4.5;
    if (dist < softR) {
      const ang = dist > 0.01 ? Math.atan2(dz, dx) : Math.PI * 0.75;
      const push = dist < zone.r ? zone.r : zone.r + ((dist - zone.r) / (softR - zone.r)) * (softR - zone.r);
      px = zone.x + Math.cos(ang) * Math.max(push, zone.r + 0.5);
      pz = zone.z + Math.sin(ang) * Math.max(push, zone.r + 0.5);
    }
  }
  px = Math.min(px, getCoastX(pz) - 2.6);
  return [px, pz];
}

const pt = (id) => {
  const p = PLACES.find((item) => item.id === id);
  return p ? [p.x, p.z] : [0, 0];
};

export const INTER_TALUKA_LINKS = [
  [pt('taluka-ghogha'), pt('alang')],
  [pt('taluka-palitana'), pt('taluka-talaja')],
  [pt('taluka-gariadhar'), pt('taluka-umrala')],
  [pt('taluka-gariadhar'), pt('taluka-jesar')],
  [pt('taluka-talaja'), pt('taluka-jesar')],
  [pt('taluka-bhavnagar'), pt('taluka-sihor')],
  [pt('taluka-umrala'), pt('taluka-vallabhipur')],
];

export const RIVER_POLYLINES = [
  // Shatrunji River (1.4x)
  [
    [-179.2, 67.2],
    [-109.2, 72.8],
    [-44.8, 75.6],
    [11.2, 92.4],
    [61.6, 114.8],
    [126.0, 128.8],
  ],
  // Kalubhar River (1.4x)
  [
    [-109.2, -75.6],
    [-67.2, -64.4],
    [-5.6, -120.4],
    [39.2, -103.6],
    [109.2, -109.2],
  ],
  // Ghelo River (1.4x)
  [
    [-91.0, -193.2],
    [-16.8, -197.4],
    [46.8, -196.0],
    [103.6, -191.8],
  ],
];

function samplePolyline(pointsXZ, bypassTowns) {
  const sampled = [];
  for (let i = 0; i < pointsXZ.length - 1; i++) {
    const [x0, z0] = pointsXZ[i];
    const [x1, z1] = pointsXZ[i + 1];
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      let x = x0 + (x1 - x0) * t;
      let z = z0 + (z1 - z0) * t;
      if (bypassTowns) [x, z] = deflectAroundTowns(x, z);
      sampled.push([x, z]);
    }
  }
  return sampled;
}

let ROAD_SEGMENTS = null;
let RIVER_SEGMENTS = null;

function ensureSegments() {
  if (ROAD_SEGMENTS && RIVER_SEGMENTS) return;
  ROAD_SEGMENTS = [
    ...REAL_ROUTES.map((r) => samplePolyline(r.points, true)),
    ...INTER_TALUKA_LINKS.map((pts) => samplePolyline(pts, true)),
    samplePolyline(
      [
        [3.5, -162.4],
        [16.8, -162.1],
        [31.5, -162.7],
        [42.7, -162.8],
      ],
      false
    ),
  ];
  RIVER_SEGMENTS = RIVER_POLYLINES.map((pts) => samplePolyline(pts, false));
}

export function isNearRiver(x, z, distThreshold = 2.6) {
  ensureSegments();
  return distToSegmentsSq(x, z, RIVER_SEGMENTS) < distThreshold * distThreshold;
}

export function isOnRoadOrRiver(x, z, roadDist = 3.4, riverDist = 3.0) {
  ensureSegments();
  if (distToSegmentsSq(x, z, ROAD_SEGMENTS) < roadDist * roadDist) return true;
  if (distToSegmentsSq(x, z, RIVER_SEGMENTS) < riverDist * riverDist) return true;
  return false;
}

function distToSegmentsSq(px, pz, polylines) {
  let minSq = Infinity;
  for (const poly of polylines) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[i + 1];
      const vx = bx - ax;
      const vz = bz - az;
      const lenSq = vx * vx + vz * vz;
      let t = lenSq > 1e-6 ? ((px - ax) * vx + (pz - az) * vz) / lenSq : 0;
      t = Math.max(0, Math.min(1, t));
      const dx = px - (ax + t * vx);
      const dz = pz - (az + t * vz);
      const dSq = dx * dx + dz * dz;
      if (dSq < minSq) minSq = dSq;
    }
  }
  return minSq;
}

/**
 * Returns true if (x, z) is on solid land and clear of all rivers, roads,
 * lakes, dams, town center structures, and previously placed houses.
 */
export function isClearForHouse(x, z, existingHouses = [], minHouseSpacing = 1.9) {
  ensureSegments();
  // 1. Must be inland and above water
  if (x > getCoastX(z) - 3.2) return false;
  if (getTerrainHeight(x, z) < 0.7) return false;

  // 2. Keep clear of Bortalav Lake & Shetrunji Dam Reservoir
  if (Math.hypot(x - 84, z + 54.6) < 11.2) return false;
  if (Math.hypot(x + 50.4, z - 75.6) < 10.5) return false;

  // 3. Keep clear of all rivers (3.8 units) and all roads (3.8 units)
  if (distToSegmentsSq(x, z, RIVER_SEGMENTS) < 3.8 * 3.8) return false;
  if (distToSegmentsSq(x, z, ROAD_SEGMENTS) < 3.8 * 3.8) return false;

  // 4. Keep clear of other houses
  const minSq = minHouseSpacing * minHouseSpacing;
  for (const [hx, hz] of existingHouses) {
    const dx = x - hx;
    const dz = z - hz;
    if (dx * dx + dz * dz < minSq) return false;
  }

  return true;
}
