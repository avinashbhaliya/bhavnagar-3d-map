import { getCoastX, getTerrainHeight } from './terrain.js';

/**
 * Clean, tangle-free District Highway & Road Polylines (1.4x world scale).
 * Every waypoint is placed cleanly outside cities, towns, Bortalav Lake,
 * Shetrunji Dam, and Velavadar Sanctuary — zero zig-zags or overlaps.
 */
export const HIGHWAY_CORRIDORS = [
  // 1. NH-51 / NH-751 Main North-South Spine: Velavadar -> Bhavnagar -> Ghogha Jct -> Talaja -> Mahuva
  {
    id: 'nh51-spine',
    kind: 'nh',
    points: [
      [18, -172],
      [16, -142],
      [14, -118],
      [58, -82],
      [108, -78],
      [119, -46],
      [132, -10],
      [108, 45],
      [68, 98],
      [34, 126],
      [8, 168],
      [-40, 212],
      [-74, 224],
      [-86, 238],
    ],
  },
  // 2. Central East-West Highway: Bhavnagar -> Sihor -> Umrala -> Gariadhar
  {
    id: 'nh-central-west',
    kind: 'nh',
    points: [
      [119, -46],
      [118, -20],
      [76, -14],
      [22, -8],
      [-24, -22],
      [-68, -46],
      [-108, -6],
      [-142, 32],
    ],
  },
];

export const DISTRICT_ROADS = [
  // Sihor -> Palitana -> Gariadhar
  [
    [22, -8],
    [-4, 24],
    [-16, 44],
    [-28, 36],
    [-68, 56],
    [-98, 46],
    [-142, 32],
  ],
  // Palitana -> Jesar -> Mahuva
  [
    [-68, 56],
    [-82, 92],
    [-98, 120],
    [-94, 174],
    [-88, 224],
  ],
  // Umrala <-> Vallabhipur <-> NH-751
  [
    [-68, -46],
    [-38, -88],
    [-6, -104],
    [14, -118],
  ],
  // Ghogha Port & Koliyak Shore spur
  [
    [132, -10],
    [152, -12],
  ],
  [
    [132, -10],
    [144, 8],
    [140, 26],
  ],
  // Talaja <-> Alang Port
  [
    [68, 98],
    [98, 102],
    [110, 104],
  ],
  // Talaja <-> Palitana link
  [
    [34, 126],
    [2, 88],
    [-16, 44],
  ],
  // Gariadhar <-> Jesar link
  [
    [-142, 32],
    [-132, 78],
    [-98, 120],
  ],
];

export const SAFARI_TRACK = [
  [16, -162],
  [26, -162],
  [36, -162.5],
  [43, -162.8],
];

export const SHETRUNJI_UPSTREAM = [
  [-179.2, 74.0],
  [-109.2, 75.5],
  [-65.5, 76.5],
];

export const SHETRUNJI_DOWNSTREAM = [
  [-38.8, 78.8],
  [-28.0, 86.0],
  [11.2, 95.0],
  [61.6, 114.8],
  [126.0, 128.8],
];

export const RIVER_POLYLINES = [
  // Shatrunji River (1.4x) — full path for road/house clearance checks
  [
    [-179.2, 74.0],
    [-109.2, 75.5],
    [-52.0, 77.5],
    [-28.0, 86.0],
    [11.2, 95.0],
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

function samplePolyline(pointsXZ) {
  const sampled = [];
  for (let i = 0; i < pointsXZ.length - 1; i++) {
    const [x0, z0] = pointsXZ[i];
    const [x1, z1] = pointsXZ[i + 1];
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      sampled.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  }
  return sampled;
}

let ROAD_SEGMENTS = null;
let RIVER_SEGMENTS = null;

let NH_SEGMENTS = null;
let DIST_SEGMENTS = null;
let FLOW_SEGMENTS = null;

function ensureSegments() {
  if (ROAD_SEGMENTS && RIVER_SEGMENTS) return;
  NH_SEGMENTS = HIGHWAY_CORRIDORS.map((r) => samplePolyline(r.points));
  DIST_SEGMENTS = [
    ...DISTRICT_ROADS.map((pts) => samplePolyline(pts)),
    samplePolyline(SAFARI_TRACK),
  ];
  ROAD_SEGMENTS = [...NH_SEGMENTS, ...DIST_SEGMENTS];
  RIVER_SEGMENTS = RIVER_POLYLINES.map((pts) => samplePolyline(pts));
  FLOW_SEGMENTS = [
    samplePolyline(SHETRUNJI_UPSTREAM),
    samplePolyline(SHETRUNJI_DOWNSTREAM),
    RIVER_SEGMENTS[1],
    RIVER_SEGMENTS[2],
  ];
}

export function getRiverFlowAt(x, z) {
  ensureSegments();
  let minSq = Infinity;
  let dirX = 1;
  let dirZ = 0;
  for (const poly of FLOW_SEGMENTS) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[i + 1];
      const vx = bx - ax;
      const vz = bz - az;
      const lenSq = vx * vx + vz * vz;
      let t = lenSq > 1e-6 ? ((x - ax) * vx + (z - az) * vz) / lenSq : 0;
      t = Math.max(0, Math.min(1, t));
      const dx = x - (ax + t * vx);
      const dz = z - (az + t * vz);
      const dSq = dx * dx + dz * dz;
      if (dSq < minSq) {
        minSq = dSq;
        const len = Math.sqrt(lenSq) || 1;
        dirX = vx / len;
        dirZ = vz / len;
      }
    }
  }
  return { dist: Math.sqrt(minSq), dirX, dirZ };
}

export function getRoadSurfaceOffset(x, z) {
  ensureSegments();
  if (distToSegmentsSq(x, z, NH_SEGMENTS) < 0.95 * 0.95) return 0.11;
  if (distToSegmentsSq(x, z, DIST_SEGMENTS) < 0.65 * 0.65) return 0.09;
  return 0;
}

export function getShatrunjayaSurfaceOffset(x, z) {
  // Summit marble courtyard
  if (Math.hypot(x + 36.12, z - 57.12) <= 7.8) return 0.30;
  // Walkable stone Ghat steps from (-31.32, 52.32) to (-21.72, 42.72)
  const ax = -31.32;
  const az = 52.32;
  const vx = 9.6;
  const vz = -9.6;
  const lenSq = vx * vx + vz * vz;
  const t = ((x - ax) * vx + (z - az) * vz) / lenSq;
  if (t >= -0.05 && t <= 1.05) {
    const px = ax + Math.max(0, Math.min(1, t)) * vx;
    const pz = az + Math.max(0, Math.min(1, t)) * vz;
    if (Math.hypot(x - px, z - pz) <= 1.55) return 0.26;
  }
  return 0;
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

/**
 * Returns true if (x, z) is on solid land and clear of all rivers, roads,
 * lakes, dams, town center structures, and previously placed houses.
 */
export function isClearForHouse(x, z, existingHouses = [], minHouseSpacing = 1.9) {
  ensureSegments();
  if (x > getCoastX(z) - 3.2) return false;
  if (getTerrainHeight(x, z) < 0.7) return false;

  // Keep clear of Bortalav Lake & Shetrunji Dam Reservoir
  if (Math.hypot(x - 84, z + 54.6) < 11.2) return false;
  if (Math.hypot(x + 50.4, z - 75.6) < 10.5) return false;

  // Keep clear of all rivers and all roads
  if (distToSegmentsSq(x, z, RIVER_SEGMENTS) < 3.8 * 3.8) return false;
  if (distToSegmentsSq(x, z, ROAD_SEGMENTS) < 3.8 * 3.8) return false;

  // Keep clear of other houses
  const minSq = minHouseSpacing * minHouseSpacing;
  for (const [hx, hz] of existingHouses) {
    const dx = x - hx;
    const dz = z - hz;
    if (dx * dx + dz * dz < minSq) return false;
  }

  return true;
}

/**
 * Returns { inLake, waterY } when (x, z) is inside Bortalav Lake or Shetrunji Dam Reservoir.
 */
export function getLakeWaterAt(x, z) {
  // 1. Bortalav (Gaurishankar Lake) near Bhavnagar City
  if (Math.hypot(x - 84, z + 54.6) < 8.4) {
    return { inLake: true, waterY: 1.35 };
  }
  // 2. Shetrunji Dam Reservoir Lake centered around (-52, 77.5)
  const lx = x + 52.0;
  const lz = z - 77.5;
  if (lx >= -15.2 && lx <= 12.2) {
    const t = Math.max(0, Math.min(1, (lx + 15.5) / 27.5));
    const halfW = 1.6 + t * 5.2;
    if (Math.abs(lz) <= halfW) {
      return { inLake: true, waterY: 2.59 };
    }
  }
  return { inLake: false, waterY: 0 };
}

/**
 * Finds the closest point on any Highway or District road and its tangent yaw,
 * so Drive/Walk mode always spawns cleanly on a real road.
 */
export function getNearestRoadPoint(x, z) {
  ensureSegments();
  let bestDistSq = Infinity;
  let bestX = x;
  let bestZ = z;
  let bestYaw = 0;

  for (const poly of [...NH_SEGMENTS, ...DIST_SEGMENTS]) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[i + 1];
      const vx = bx - ax;
      const vz = bz - az;
      const lenSq = vx * vx + vz * vz;
      if (lenSq < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq));
      const px = ax + t * vx;
      const pz = az + t * vz;
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = px;
        bestZ = pz;
        bestYaw = Math.atan2(vx, vz);
      }
    }
  }
  return { x: bestX, z: bestZ, yaw: bestYaw };
}
