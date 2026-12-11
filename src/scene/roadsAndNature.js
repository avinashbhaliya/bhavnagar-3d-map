import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getCoastX, getTerrainHeight } from './terrain.js';
import { REAL_ROUTES } from '../data/realRoutes.js';
import {
  BYPASS_ZONES,
  deflectAroundTowns,
  INTER_TALUKA_LINKS,
  RIVER_POLYLINES,
  isNearRiver,
  isOnRoadOrRiver,
} from './placementCheck.js';

/**
 * Builds a stylized low-poly 3D car geometry (body + cabin + 4 wheels) oriented along +Z,
 * with vertex colors so instanceColor tints the car body while keeping dark windows & tires.
 */
function createCarGeometry() {
  const parts = [];
  const addPart = (geo, r, g, b) => {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    const count = nonIdx.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(nonIdx);
  };

  // Car lower body (white vertex color -> tinted by instanceColor)
  const body = new THREE.BoxGeometry(0.66, 0.24, 1.42);
  body.translate(0, 0.22, 0);
  addPart(body, 1, 1, 1);

  // Cabin / windshield (dark tinted glass)
  const cabin = new THREE.BoxGeometry(0.52, 0.21, 0.72);
  cabin.translate(0, 0.43, -0.06);
  addPart(cabin, 0.18, 0.25, 0.34);

  // Roof cap (body color)
  const roof = new THREE.BoxGeometry(0.48, 0.04, 0.56);
  roof.translate(0, 0.54, -0.08);
  addPart(roof, 1, 1, 1);

  // 4 Wheels (dark rubber)
  const wheelCoords = [
    [-0.33, 0.13, 0.44],
    [0.33, 0.13, 0.44],
    [-0.33, 0.13, -0.44],
    [0.33, 0.13, -0.44],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = new THREE.CylinderGeometry(0.13, 0.13, 0.09, 10);
    w.rotateZ(Math.PI / 2);
    w.translate(wx, wy, wz);
    addPart(w, 0.12, 0.12, 0.14);
  }

  return mergeGeometries(parts, false);
}

/**
 * Samples terrain height along a 2D [x, z] polyline and builds a flat terrain-hugging ribbon mesh.
 */
function buildTerrainRibbon(pointsXZ, width, yOffset, material, segments = 100, bypassTowns = false) {
  const rawPts = [];
  for (let i = 0; i < pointsXZ.length - 1; i++) {
    const [x0, z0] = pointsXZ[i];
    const [x1, z1] = pointsXZ[i + 1];
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 8));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      let x = x0 + (x1 - x0) * t;
      let z = z0 + (z1 - z0) * t;
      if (bypassTowns) [x, z] = deflectAroundTowns(x, z);
      const y = Math.max(0.18, getTerrainHeight(x, z)) + yOffset;
      rawPts.push(new THREE.Vector3(x, y, z));
    }
  }
  let [lx, lz] = pointsXZ[pointsXZ.length - 1];
  if (bypassTowns) [lx, lz] = deflectAroundTowns(lx, lz);
  rawPts.push(new THREE.Vector3(lx, Math.max(0.18, getTerrainHeight(lx, lz)) + yOffset, lz));

  const curve = new THREE.CatmullRomCurve3(rawPts);
  const totalLen = curve.getLength();
  const positions = [];
  const uvs = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    right.crossVectors(tan, up).normalize().multiplyScalar(width);

    const lxPos = pt.x - right.x;
    const lzPos = pt.z - right.z;
    const rxPos = pt.x + right.x;
    const rzPos = pt.z + right.z;

    const bridgeLift = bypassTowns && isNearRiver(pt.x, pt.z, 2.8) ? 0.55 : 0;
    const ly = Math.max(0.16, getTerrainHeight(lxPos, lzPos)) + yOffset + bridgeLift;
    const ry = Math.max(0.16, getTerrainHeight(rxPos, rzPos)) + yOffset + bridgeLift;

    positions.push(lxPos, ly, lzPos, rxPos, ry, rzPos);
    uvs.push(0, t * (totalLen * 0.12), 1, t * (totalLen * 0.12));
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { mesh: new THREE.Mesh(geo, material), curve };
}

/**
 * Adds Bhavnagar District highways (NH-51 & state/district roads),
 * 3 major rivers (Shatrunji + Dam, Kalubhar, Ghelo), and forest/jungle zones.
 */
export function createRoadsAndNature(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // ==========================================
  // 1. REAL ROAD NETWORK (OSM / OSRM Routes)
  // ==========================================
  const nhMat = new THREE.MeshStandardMaterial({
    color: '#2b313d',
    roughness: 0.85,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shMat = new THREE.MeshStandardMaterial({
    color: '#454d5c',
    roughness: 0.88,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const centerLineMat = new THREE.MeshBasicMaterial({
    color: '#f7c843',
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const roadCurves = [];
  const nhCurves = [];

  const nh51Coastal = REAL_ROUTES.find((r) => r.id === 'nh51-coastal');
  const nh51Mahuva = REAL_ROUTES.find((r) => r.id === 'nh51-mahuva');
  const combinedRoutes = [
    ...(nh51Coastal && nh51Mahuva
      ? [
          {
            ...nh51Coastal,
            id: 'nh51-full',
            points: [...nh51Coastal.points.slice(0, -2), ...nh51Mahuva.points.slice(2)],
          },
        ]
      : []),
    ...REAL_ROUTES.filter((r) => r.id !== 'nh51-coastal' && r.id !== 'nh51-mahuva'),
  ];

  combinedRoutes.forEach((route) => {
    const isNH = route.kind === 'nh';
    const segs = Math.max(80, route.points.length * 4);
    const { mesh, curve } = buildTerrainRibbon(
      route.points,
      isNH ? 0.78 : 0.48,
      isNH ? 0.28 : 0.24,
      isNH ? nhMat : shMat,
      segs,
      true
    );
    group.add(mesh);
    roadCurves.push(curve);

    if (isNH) {
      nhCurves.push(curve);
      const { mesh: stripe } = buildTerrainRibbon(route.points, 0.13, 0.34, centerLineMat, segs, true);
      group.add(stripe);
    }

    // Add single clean concrete bridge deck where a road crosses a river
    let bridgeCooldown = 0;
    for (let s = 0; s <= 70; s++) {
      if (bridgeCooldown > 0) {
        bridgeCooldown--;
        continue;
      }
      const ptOnRoad = curve.getPointAt(s / 70);
      if (isNearRiver(ptOnRoad.x, ptOnRoad.z, 1.8)) {
        const tan = curve.getTangentAt(s / 70);
        const bridgeDeck = new THREE.Mesh(
          new THREE.BoxGeometry(isNH ? 2.1 : 1.4, 0.35, 5.4),
          new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 })
        );
        bridgeDeck.position.set(ptOnRoad.x, Math.max(0.4, getTerrainHeight(ptOnRoad.x, ptOnRoad.z)) + 0.45, ptOnRoad.z);
        bridgeDeck.rotation.y = Math.atan2(tan.x, tan.z);
        bridgeDeck.castShadow = true;
        group.add(bridgeDeck);
        bridgeCooldown = 16;
      }
    }
  });

  // Inter-taluka connectors so every neighboring taluka links to each other cleanly
  INTER_TALUKA_LINKS.forEach((pts) => {
    const { mesh } = buildTerrainRibbon(pts, 0.46, 0.23, shMat, 45, true);
    group.add(mesh);
  });

  // Rough unpaved dirt safari track leading from the outer highway to Velavadar Watchtower edge
  const dirtMat = new THREE.MeshStandardMaterial({ color: '#a88e64', roughness: 0.96, side: THREE.DoubleSide });
  const { mesh: safariTrack } = buildTerrainRibbon(
    [
      [3.5, -162.4],
      [16.8, -162.1],
      [31.5, -162.7],
      [42.7, -162.8],
    ],
    0.48,
    0.2,
    dirtMat,
    30
  );
  group.add(safariTrack);

  // Simple inner unpaved (kaccho) roads inside each city & taluka town
  BYPASS_ZONES.forEach((zone) => {
    const innerR = zone.r * 0.45;
    const { mesh: lane1 } = buildTerrainRibbon(
      [
        [zone.x - innerR, zone.z],
        [zone.x, zone.z],
        [zone.x + innerR, zone.z],
      ],
      0.38,
      0.19,
      dirtMat,
      16
    );
    const { mesh: lane2 } = buildTerrainRibbon(
      [
        [zone.x, zone.z - innerR],
        [zone.x, zone.z],
        [zone.x, zone.z + innerR],
      ],
      0.38,
      0.19,
      dirtMat,
      16
    );
    group.add(lane1, lane2);
  });

  // Moving 3D cars along main highways
  const carCount = 18;
  const carGeo = createCarGeometry();
  const carMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.35,
    metalness: 0.25,
  });
  const cars = new THREE.InstancedMesh(carGeo, carMat, carCount);
  cars.castShadow = true;
  const carColors = ['#ffcf5a', '#f8fafc', '#ef4444', '#38bdf8', '#f97316', '#cbd5e1'];
  const cCol = new THREE.Color();
  for (let i = 0; i < carCount; i++) {
    cars.setColorAt(i, cCol.set(carColors[i % carColors.length]));
  }
  group.add(cars);

  // ==========================================
  // 2. MAJOR RIVERS (Animated Flowing Water) & SHETRUNJI DAM
  // ==========================================
  const riverMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flow = vUv.y * 2.6 - uTime * 1.65;
        float ripple1 = sin(flow * 4.5 + sin(vUv.x * 9.0) * 1.4);
        float ripple2 = sin(flow * 8.2 - vUv.x * 12.0 + uTime * 0.7);
        float streak = smoothstep(0.45, 0.98, (ripple1 * 0.6 + ripple2 * 0.4) * 0.5 + 0.5);
        float bank = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 deep = vec3(0.09, 0.44, 0.62);
        vec3 shallow = vec3(0.18, 0.60, 0.76);
        vec3 foam = vec3(0.78, 0.95, 1.0);
        vec3 col = mix(shallow, deep, bank);
        col = mix(col, foam, streak * 0.42 * bank);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const damLakeMat = new THREE.MeshStandardMaterial({
    color: '#2584ad',
    roughness: 0.22,
    metalness: 0.18,
  });

  // Shatrunji River (West -> Shetrunji Dam near Palitana -> Talaja -> Gulf of Khambhat)
  const shatrunji = buildTerrainRibbon(RIVER_POLYLINES[0], 1.8, 0.22, riverMat, 100);
  group.add(shatrunji.mesh);

  // Shetrunji Dam Reservoir & Concrete Dam Wall near Palitana (-50.4, 75.6)
  const damLakeGeo = new THREE.CircleGeometry(8.0, 24);
  damLakeGeo.rotateX(-Math.PI / 2);
  const damLake = new THREE.Mesh(damLakeGeo, damLakeMat);
  damLake.position.set(-50.4, Math.max(0.3, getTerrainHeight(-50.4, 75.6)) + 0.16, 75.6);
  group.add(damLake);

  const damWall = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 2.0, 14),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 })
  );
  damWall.position.set(-41.3, Math.max(0.3, getTerrainHeight(-41.3, 75.6)) + 0.7, 75.6);
  damWall.castShadow = true;
  group.add(damWall);

  // Kalubhar River (Umrala -> Vallabhipur -> Gulf of Khambhat)
  const kalubhar = buildTerrainRibbon(RIVER_POLYLINES[1], 1.3, 0.22, riverMat, 80);
  group.add(kalubhar.mesh);

  // Ghelo River (Northern Bhal border, cleanly north of Velavadar sanctuary -> Gulf)
  const ghelo = buildTerrainRibbon(RIVER_POLYLINES[2], 1.15, 0.22, riverMat, 70);
  group.add(ghelo.mesh);

  // ==========================================
  // 3. JUNGLES, VICTORIA PARK & SAVANNAH GRASS
  // ==========================================
  let seed = 9001;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  // Dense canopy clusters: Victoria Park, Shatrunjaya slopes, Jesar hills, Mahuva
  const jungleZones = [
    { x: 89.6, z: -54.6, r: 14, count: 160, color: '#2b6e34', scaleY: 1.15 }, // Victoria Park Forest
    { x: -36.12, z: 57.12, r: 26, count: 180, color: '#397336', scaleY: 1.0 },  // Shatrunjaya Hill Forest
    { x: -114.94, z: 120.54, r: 28, count: 170, color: '#2f6932', scaleY: 1.1 }, // Jesar Hill Jungle
    { x: -63.84, z: 238.84, r: 30, count: 200, color: '#3e853c', scaleY: 1.45 }, // Mahuva Coconut Groves
  ];

  const totalTrees = jungleZones.reduce((sum, z) => sum + z.count, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.24, 1.3, 5);
  trunkGeo.translate(0, 0.65, 0);
  const crownGeo = new THREE.DodecahedronGeometry(0.95, 0);
  crownGeo.translate(0, 2.0, 0);

  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.92 }),
    totalTrees
  );
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }),
    totalTrees
  );

  const dummy = new THREE.Object3D();
  const tCol = new THREE.Color();
  let tIdx = 0;

  jungleZones.forEach((zone) => {
    for (let i = 0; i < zone.count; i++) {
      const a = rnd() * Math.PI * 2;
      const dist = Math.sqrt(rnd()) * zone.r;
      const tx = zone.x + Math.cos(a) * dist;
      const tz = zone.z + Math.sin(a) * dist;
      if (tx > getCoastX(tz) - 3) continue;
      if (Math.hypot(tx - 84, tz + 54.6) < 9.5) continue; // keep out of Bortalav Lake
      const ty = getTerrainHeight(tx, tz);
      if (ty < 0.8) continue;
      if (isOnRoadOrRiver(tx, tz, 2.6, 2.8)) continue;

      const sc = 0.75 + rnd() * 0.85;
      dummy.position.set(tx, ty - 0.1, tz);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * zone.scaleY, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(tIdx, dummy.matrix);
      crowns.setMatrixAt(tIdx, dummy.matrix);
      tCol.set(zone.color).offsetHSL((rnd() - 0.5) * 0.04, 0, (rnd() - 0.5) * 0.08);
      crowns.setColorAt(tIdx, tCol);
      tIdx++;
    }
  });
  trunks.count = tIdx;
  crowns.count = tIdx;
  group.add(trunks, crowns);

  // Velavadar Golden Savannah Grass Tufts
  const grassCount = 450;
  const grassGeo = new THREE.ConeGeometry(0.28, 1.1, 4);
  grassGeo.translate(0, 0.55, 0);
  const grassMesh = new THREE.InstancedMesh(
    grassGeo,
    new THREE.MeshStandardMaterial({ color: '#d4b859', roughness: 0.9 }),
    grassCount
  );
  let gIdx = 0;
  for (let i = 0; i < grassCount; i++) {
    const a = rnd() * Math.PI * 2;
    const dist = Math.sqrt(rnd()) * 26;
    const gx = 46.76 + Math.cos(a) * dist;
    const gz = -162.82 + Math.sin(a) * dist;
    if (gx > getCoastX(gz) - 3) continue;
    const gy = getTerrainHeight(gx, gz);
    if (gy < 0.6) continue;
    if (isOnRoadOrRiver(gx, gz, 2.4, 2.6)) continue;
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set((rnd() - 0.5) * 0.2, rnd() * Math.PI, (rnd() - 0.5) * 0.2);
    dummy.scale.set(1, 0.6 + rnd() * 0.9, 1);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx++, dummy.matrix);
  }
  grassMesh.count = gIdx;
  group.add(grassMesh);

  // Unique Flat-Topped Savannah Acacia / Babul Trees inside Velavadar Sanctuary
  const acaciaCount = 22;
  const acTrunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.2, 6);
  acTrunkGeo.translate(0, 1.1, 0);
  const acCanopyGeo = new THREE.CylinderGeometry(1.9, 0.85, 0.55, 8);
  acCanopyGeo.translate(0, 2.35, 0);
  const acTopGeo = new THREE.CylinderGeometry(1.2, 1.75, 0.35, 8);
  acTopGeo.translate(0, 2.75, 0);

  const acTrunks = new THREE.InstancedMesh(
    acTrunkGeo,
    new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.92 }),
    acaciaCount
  );
  const acCanopies = new THREE.InstancedMesh(
    acCanopyGeo,
    new THREE.MeshStandardMaterial({ color: '#6b8e3d', roughness: 0.85 }),
    acaciaCount
  );
  const acTops = new THREE.InstancedMesh(
    acTopGeo,
    new THREE.MeshStandardMaterial({ color: '#7fa348', roughness: 0.85 }),
    acaciaCount
  );
  acTrunks.castShadow = true;
  acCanopies.castShadow = true;

  let aIdx = 0;
  for (let i = 0; i < acaciaCount; i++) {
    const a = (i / acaciaCount) * Math.PI * 2 + rnd() * 0.4;
    const dist = 5.5 + Math.sqrt(rnd()) * 16.5;
    const ax = 46.76 + Math.cos(a) * dist;
    const az = -162.82 + Math.sin(a) * dist;
    if (ax > getCoastX(az) - 3.5) continue;
    const ay = getTerrainHeight(ax, az);
    if (ay < 0.7) continue;
    if (isOnRoadOrRiver(ax, az, 2.8, 2.8)) continue;

    const sc = 0.85 + rnd() * 0.55;
    dummy.position.set(ax, ay - 0.05, az);
    dummy.rotation.set((rnd() - 0.5) * 0.08, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.08);
    dummy.scale.set(sc, sc * (0.9 + rnd() * 0.3), sc);
    dummy.updateMatrix();
    acTrunks.setMatrixAt(aIdx, dummy.matrix);
    acCanopies.setMatrixAt(aIdx, dummy.matrix);
    acTops.setMatrixAt(aIdx, dummy.matrix);
    aIdx++;
  }
  acTrunks.count = aIdx;
  acCanopies.count = aIdx;
  acTops.count = aIdx;
  group.add(acTrunks, acCanopies, acTops);

  // Animation helper for moving highway vehicles
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const carDummy = new THREE.Object3D();

  return {
    update(time) {
      riverMat.uniforms.uTime.value = time;
      for (let i = 0; i < carCount; i++) {
        const curve = nhCurves[i % nhCurves.length]; // Animate along real NH corridors
        const speed = 0.025 + (i % 3) * 0.008;
        const dir = i % 2 === 0 ? 1 : -1;
        let t = (time * speed * dir + i / carCount) % 1;
        if (t < 0) t += 1;
        curve.getPointAt(t, tmpPos);
        curve.getTangentAt(t, tmpTan);
        carDummy.position.set(tmpPos.x, tmpPos.y + 0.06, tmpPos.z);
        carDummy.lookAt(tmpPos.x + tmpTan.x * dir, tmpPos.y + 0.06, tmpPos.z + tmpTan.z * dir);
        carDummy.updateMatrix();
        cars.setMatrixAt(i, carDummy.matrix);
      }
      cars.instanceMatrix.needsUpdate = true;
    },
  };
}
