import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getBankTerrainHeight, getCoastX, getTerrainHeight } from './terrain.js';
import { getAsphaltPBR, getConcretePBR } from './pbrTextures.js';
import {
  HIGHWAY_CORRIDORS,
  DISTRICT_ROADS,
  SAFARI_TRACK,
  RIVER_POLYLINES,
  SHETRUNJI_UPSTREAM,
  SHETRUNJI_DOWNSTREAM,
  getRiverFlowAt,
  isNearRiver,
  isOnRoadOrRiver,
} from './placementCheck.js';

function addColoredPart(parts, geo, r, g, b, scale = 0.58) {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  if (scale !== 1) nonIdx.scale(scale, scale, scale);
  nonIdx.computeVertexNormals();
  const count = nonIdx.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  parts.push(nonIdx);
}

/**
 * Builds the same Lamborghini-style wedge Supercar geometry as the player's car
 * (oriented along +Z at 0.58x scale), with vertex colors so instanceColor tints the body.
 */
function createCarGeometry() {
  const parts = [];

  // Aggressive wedge side profile extruded along X
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-1.35, 0.18);
  wedgeShape.lineTo(1.38, 0.16);
  wedgeShape.lineTo(1.42, 0.34);
  wedgeShape.lineTo(0.45, 0.58);
  wedgeShape.lineTo(-0.08, 0.82);
  wedgeShape.lineTo(-0.78, 0.68);
  wedgeShape.lineTo(-1.35, 0.56);
  wedgeShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.62);
  bodyGeo.rotateY(-Math.PI / 2);
  addColoredPart(parts, bodyGeo, 1, 1, 1);

  // Tinted cockpit canopy
  const canopy = new THREE.BoxGeometry(0.98, 0.24, 1.15);
  canopy.rotateX(0.18);
  canopy.translate(0, 0.68, 0.05);
  addColoredPart(parts, canopy, 0.12, 0.2, 0.32);

  // Rear carbon GT wing spoiler + struts + endplates
  const wing = new THREE.BoxGeometry(1.38, 0.06, 0.34);
  wing.translate(0, 0.87, -1.25);
  addColoredPart(parts, wing, 0.1, 0.12, 0.16);
  for (const sx of [-0.42, 0.42]) {
    const strut = new THREE.BoxGeometry(0.06, 0.26, 0.14);
    strut.translate(sx, 0.72, -1.22);
    addColoredPart(parts, strut, 0.1, 0.12, 0.16);
  }
  for (const ex of [-0.69, 0.69]) {
    const endplate = new THREE.BoxGeometry(0.04, 0.2, 0.38);
    endplate.translate(ex, 0.86, -1.25);
    addColoredPart(parts, endplate, 0.1, 0.12, 0.16);
  }

  // Front splitter, side skirts, side air intakes, side mirrors & diffuser fins
  const splitter = new THREE.BoxGeometry(1.32, 0.06, 0.3);
  splitter.translate(0, 0.16, 1.32);
  addColoredPart(parts, splitter, 0.1, 0.12, 0.16);

  for (const side of [-1, 1]) {
    const skirt = new THREE.BoxGeometry(0.08, 0.08, 1.9);
    skirt.translate(side * 0.65, 0.17, 0);
    addColoredPart(parts, skirt, 0.1, 0.12, 0.16);

    const intake = new THREE.BoxGeometry(0.06, 0.22, 0.44);
    intake.translate(side * 0.63, 0.42, -0.35);
    addColoredPart(parts, intake, 0.1, 0.12, 0.16);

    const mirror = new THREE.BoxGeometry(0.18, 0.08, 0.12);
    mirror.translate(side * 0.72, 0.62, 0.42);
    addColoredPart(parts, mirror, 1, 1, 1);
  }

  for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
    const fin = new THREE.BoxGeometry(0.04, 0.14, 0.22);
    fin.translate(fx, 0.2, -1.36);
    addColoredPart(parts, fin, 0.1, 0.12, 0.16);
  }

  // Wide sport wheels + gold alloy rims
  for (const [wx, wz] of [[-0.64, 0.82], [0.64, 0.82], [-0.66, -0.82], [0.66, -0.82]]) {
    const w = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 12);
    w.rotateZ(Math.PI / 2);
    w.translate(wx, 0.24, wz);
    addColoredPart(parts, w, 0.1, 0.11, 0.14);

    const rim = new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8);
    rim.rotateZ(Math.PI / 2);
    rim.translate(wx, 0.24, wz);
    addColoredPart(parts, rim, 0.96, 0.8, 0.12);
  }

  // Headlights & glowing taillights
  for (const hx of [-0.44, 0.44]) {
    const hl = new THREE.BoxGeometry(0.22, 0.07, 0.08);
    hl.translate(hx, 0.36, 1.38);
    addColoredPart(parts, hl, 1.0, 0.97, 0.75);

    const tl = new THREE.BoxGeometry(0.3, 0.09, 0.08);
    tl.translate(hx, 0.46, -1.36);
    addColoredPart(parts, tl, 0.98, 0.2, 0.2);
  }
  const tailBar = new THREE.BoxGeometry(0.56, 0.04, 0.06);
  tailBar.translate(0, 0.46, -1.36);
  addColoredPart(parts, tailBar, 0.98, 0.2, 0.2);

  // Dual exhaust pipes
  for (const ex of [-0.26, 0.26]) {
    const pipe = new THREE.CylinderGeometry(0.065, 0.075, 0.22, 8);
    pipe.rotateX(Math.PI / 2);
    pipe.translate(ex, 0.24, -1.4);
    addColoredPart(parts, pipe, 0.6, 0.65, 0.72);
  }

  return mergeGeometries(parts, false);
}

/**
 * Builds the same sculpted Ninja-style Superbike + full-limb tucked rider geometry
 * (oriented along +Z at 0.58x scale), tinted by instanceColor on the fairing/tank/tail.
 */
function createTrafficBikeGeometry(variant = 'sport') {
  const parts = [];

  // Racing tires + gold alloy rims + brake discs
  for (const [wz, r] of [[0.84, 0.29], [-0.82, 0.3]]) {
    const bw = new THREE.CylinderGeometry(r, r, 0.18, 12);
    bw.rotateZ(Math.PI / 2);
    bw.translate(0, r, wz);
    addColoredPart(parts, bw, 0.1, 0.11, 0.14);

    const bRim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.2, 8);
    bRim.rotateZ(Math.PI / 2);
    bRim.translate(0, r, wz);
    addColoredPart(parts, bRim, 0.96, 0.8, 0.12);

    const disc = new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.21, 8);
    disc.rotateZ(Math.PI / 2);
    disc.translate(0, r, wz);
    addColoredPart(parts, disc, 0.78, 0.82, 0.88);
  }

  // Front mudguard fender & twin gold forks
  const frontFender = new THREE.BoxGeometry(0.18, 0.05, 0.36);
  frontFender.rotateX(0.22);
  frontFender.translate(0, 0.58, 0.78);
  addColoredPart(parts, frontFender, 1, 1, 1);

  for (const fx of [-0.1, 0.1]) {
    const fork = new THREE.CylinderGeometry(0.036, 0.042, 0.82, 6);
    fork.rotateX(-0.46);
    fork.translate(fx, 0.62, 0.64);
    addColoredPart(parts, fork, 0.96, 0.8, 0.12);
  }

  // Exposed dark engine block
  const engine = new THREE.BoxGeometry(0.28, 0.32, 0.68);
  engine.translate(0, 0.44, 0.08);
  addColoredPart(parts, engine, 0.12, 0.14, 0.18);

  // Sculpted aerodynamic Ninja fairing + curved fuel tank + upswept tail
  const bikeProfile = new THREE.Shape();
  bikeProfile.moveTo(-0.88, 0.86);
  bikeProfile.lineTo(-0.34, 0.72);
  bikeProfile.quadraticCurveTo(0.08, 0.96, 0.42, 0.88);
  bikeProfile.lineTo(0.92, 0.74);
  bikeProfile.lineTo(0.76, 0.52);
  bikeProfile.lineTo(0.22, 0.34);
  bikeProfile.lineTo(-0.18, 0.42);
  bikeProfile.lineTo(-0.56, 0.66);
  bikeProfile.closePath();

  const bikeBodyGeo = new THREE.ExtrudeGeometry(bikeProfile, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  bikeBodyGeo.translate(0, 0, -0.13);
  bikeBodyGeo.rotateY(-Math.PI / 2);
  addColoredPart(parts, bikeBodyGeo, 1, 1, 1);

  const windscreen = new THREE.BoxGeometry(0.26, 0.24, 0.34);
  windscreen.rotateX(-0.68);
  windscreen.translate(0, 0.92, 0.68);
  addColoredPart(parts, windscreen, 0.12, 0.2, 0.32);

  for (const hx of [-0.08, 0.08]) {
    const hl = new THREE.BoxGeometry(0.07, 0.045, 0.06);
    hl.translate(hx, 0.7, 0.93);
    addColoredPart(parts, hl, 1.0, 0.97, 0.75);
  }

  const tailLight = new THREE.BoxGeometry(0.16, 0.05, 0.06);
  tailLight.translate(0, 0.84, -0.9);
  addColoredPart(parts, tailLight, 0.98, 0.2, 0.2);

  const swingarm = new THREE.BoxGeometry(0.22, 0.08, 0.72);
  swingarm.translate(0, 0.34, -0.48);
  addColoredPart(parts, swingarm, 0.12, 0.14, 0.18);

  const seat = new THREE.BoxGeometry(0.24, 0.07, 0.44);
  seat.translate(0, 0.78, -0.18);
  addColoredPart(parts, seat, 0.1, 0.12, 0.15);

  for (const ex of [-0.14, 0.14]) {
    const pipe = new THREE.CylinderGeometry(0.04, 0.052, 0.54, 6);
    pipe.rotateX(Math.PI / 2.3);
    pipe.translate(ex, 0.48, -0.66);
    addColoredPart(parts, pipe, 0.78, 0.82, 0.88);

    const bMirror = new THREE.BoxGeometry(0.14, 0.05, 0.07);
    bMirror.translate(ex * 2.1, 0.98, 0.62);
    addColoredPart(parts, bMirror, 0.12, 0.14, 0.18);
  }

  const handleBar = new THREE.BoxGeometry(0.62, 0.045, 0.06);
  handleBar.translate(0, 0.87, 0.46);
  addColoredPart(parts, handleBar, 0.12, 0.14, 0.18);

  // Full-Limb Tucked Rider (torso + arms gripping handlebars + legs on footpegs + helmet)
  const lean = variant === 'cruiser' ? 0.36 : 0.68;
  const torso = new THREE.BoxGeometry(0.32, 0.48, 0.22);
  torso.rotateX(lean);
  torso.translate(0, 1.02, -0.02);
  addColoredPart(parts, torso, 0.1, 0.14, 0.22);

  for (const side of [-1, 1]) {
    const upperArm = new THREE.CylinderGeometry(0.052, 0.044, 0.34, 6);
    upperArm.rotateZ(side * -0.18);
    upperArm.rotateX(1.05);
    upperArm.translate(side * 0.2, 1.04, 0.16);
    addColoredPart(parts, upperArm, 0.1, 0.14, 0.22);

    const foreArm = new THREE.CylinderGeometry(0.042, 0.036, 0.3, 6);
    foreArm.rotateZ(side * -0.12);
    foreArm.rotateX(1.35);
    foreArm.translate(side * 0.25, 0.92, 0.36);
    addColoredPart(parts, foreArm, 0.1, 0.14, 0.22);

    const thigh = new THREE.CylinderGeometry(0.068, 0.056, 0.36, 6);
    thigh.rotateZ(side * 0.15);
    thigh.rotateX(-0.95);
    thigh.translate(side * 0.16, 0.72, 0.02);
    addColoredPart(parts, thigh, 0.12, 0.16, 0.24);

    const shin = new THREE.CylinderGeometry(0.054, 0.044, 0.36, 6);
    shin.rotateX(0.38);
    shin.translate(side * 0.18, 0.48, -0.04);
    addColoredPart(parts, shin, 0.12, 0.16, 0.24);

    const boot = new THREE.BoxGeometry(0.09, 0.07, 0.18);
    boot.translate(side * 0.18, 0.33, -0.12);
    addColoredPart(parts, boot, 0.08, 0.09, 0.12);
  }

  const helmet = new THREE.SphereGeometry(0.16, 10, 8);
  helmet.translate(0, 1.24, 0.22);
  addColoredPart(parts, helmet, 0.96, 0.97, 0.99);

  const visor = new THREE.BoxGeometry(0.22, 0.08, 0.14);
  visor.translate(0, 1.23, 0.34);
  addColoredPart(parts, visor, 0.12, 0.2, 0.32);

  return mergeGeometries(parts, false);
}

function sampleBridgeLift(x, z) {
  const rDist = getRiverFlowAt(x, z).dist;
  if (rDist >= 4.4) return 0;
  const t = Math.max(0, Math.min(1, (rDist - 1.2) / 3.2));
  const smooth = 1 - t * t * (3 - 2 * t);
  return smooth * 0.34;
}

/**
 * Samples terrain height along a 2D [x, z] polyline and builds a flat terrain-hugging ribbon mesh.
 */
function buildTerrainRibbon(pointsXZ, width, yOffset, material, segments = 100, mode = 'terrain') {
  const rawPts = [];
  const getH = (x, z) => {
    if (mode === 'road') {
      return Math.max(0.18, getBankTerrainHeight(x, z)) + sampleBridgeLift(x, z) + yOffset;
    }
    if (mode === 'river') {
      const bankH = getBankTerrainHeight(x, z);
      return Math.max(0.05, bankH + yOffset);
    }
    return Math.max(0.18, getTerrainHeight(x, z)) + yOffset;
  };
  for (let i = 0; i < pointsXZ.length - 1; i++) {
    const [x0, z0] = pointsXZ[i];
    const [x1, z1] = pointsXZ[i + 1];
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      rawPts.push(new THREE.Vector3(x, getH(x, z), z));
    }
  }
  const [lx, lz] = pointsXZ[pointsXZ.length - 1];
  rawPts.push(new THREE.Vector3(lx, getH(lx, lz), lz));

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

    const ly = mode === 'river' ? getH(pt.x, pt.z) : getH(lxPos, lzPos);
    const ry = mode === 'river' ? ly : getH(rxPos, rzPos);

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

  // Add grounded side skirts for roads and rivers so there is never a visible gap with terrain
  if ((mode === 'road' || mode === 'river') && width > 0.2) {
    const baseVertCount = (segments + 1) * 2;
    const skirtDepth = 0.45;
    for (let i = 0; i <= segments; i++) {
      const idx = i * 6;
      const lxPos = positions[idx];
      const ly = positions[idx + 1];
      const lzPos = positions[idx + 2];
      const rxPos = positions[idx + 3];
      const ry = positions[idx + 4];
      const rzPos = positions[idx + 5];
      positions.push(lxPos, ly - skirtDepth, lzPos, rxPos, ry - skirtDepth, rzPos);
      uvs.push(0, 0, 1, 0);
      if (i < segments) {
        const topL = i * 2;
        const topR = topL + 1;
        const topL2 = (i + 1) * 2;
        const topR2 = topL2 + 1;
        const botL = baseVertCount + i * 2;
        const botR = botL + 1;
        const botL2 = baseVertCount + (i + 1) * 2;
        const botR2 = botL2 + 1;
        indices.push(topL, botL, topL2, topL2, botL, botL2);
        indices.push(topR, topR2, botR, topR2, botR2, botR);
      }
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
  const obstacles = [];

  // ==========================================
  // 1. REAL ROAD NETWORK (OSM / OSRM Routes)
  // ==========================================
  const asphaltPBR = getAsphaltPBR();
  const concretePBR = getConcretePBR();
  const nhMat = new THREE.MeshStandardMaterial({
    color: '#2b313d',
    map: asphaltPBR.map,
    normalMap: asphaltPBR.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: asphaltPBR.roughnessMap,
    roughness: 0.86,
    metalness: 0.06,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shMat = new THREE.MeshStandardMaterial({
    color: '#454d5c',
    map: asphaltPBR.map,
    normalMap: asphaltPBR.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: asphaltPBR.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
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

  const addBridgesForCurve = (curve, isNH) => {
    const steps = isNH ? 260 : 120;
    let bridgeCooldown = 0;
    const bridgeDeckMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      map: concretePBR.map,
      normalMap: concretePBR.normalMap,
      roughnessMap: concretePBR.roughnessMap,
      roughness: 0.76,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      normalMap: concretePBR.normalMap,
      roughness: 0.62,
      metalness: 0.25,
    });
    for (let s = 0; s <= steps; s++) {
      if (bridgeCooldown > 0) {
        bridgeCooldown--;
        continue;
      }
      const ptOnRoad = curve.getPointAt(s / steps);
      if (isNearRiver(ptOnRoad.x, ptOnRoad.z, 2.0)) {
        const tan = curve.getTangentAt(s / steps);
        const bankY = Math.max(0.4, getBankTerrainHeight(ptOnRoad.x, ptOnRoad.z));
        const w = isNH ? 2.15 : 1.45;
        const deckLen = 5.4;
        const rampLen = 2.8;
        const deckTopY = bankY + 0.56;
        const roadY = bankY + (isNH ? 0.28 : 0.23);

        const bridgeGroup = new THREE.Group();
        bridgeGroup.position.set(ptOnRoad.x, deckTopY, ptOnRoad.z);
        bridgeGroup.rotation.y = Math.atan2(tan.x, tan.z);

        // Main horizontal bridge slab (underneath the lifted road ribbon)
        const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, deckLen), bridgeDeckMat);
        deck.position.y = -0.14;
        deck.castShadow = true;
        deck.receiveShadow = true;
        bridgeGroup.add(deck);

        // Sloped approach ramps on both ends tucking cleanly into road surface (zero floating gap)
        const drop = deckTopY - roadY + 0.18;
        const rampAngle = Math.atan2(drop, rampLen);
        const rampHyp = Math.hypot(rampLen, drop);
        for (const dir of [-1, 1]) {
          const ramp = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, rampHyp), bridgeDeckMat);
          ramp.position.set(0, -0.14 - drop * 0.5, dir * (deckLen * 0.5 + rampLen * 0.5 - 0.1));
          ramp.rotation.x = dir * rampAngle;
          ramp.castShadow = true;
          bridgeGroup.add(ramp);
        }

        // Side railings (clear of the road lanes)
        for (const rx of [-w * 0.48, w * 0.48]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, deckLen), railMat);
          rail.position.set(rx, 0.16, 0);
          bridgeGroup.add(rail);
        }

        // Side support piers down into riverbed (outer edges so they never block road)
        for (const pz of [-1.9, 1.9]) {
          for (const px of [-w * 0.42, w * 0.42]) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.7, 0.32), railMat);
            pillar.position.set(px, -0.95, pz);
            bridgeGroup.add(pillar);
          }
        }

        group.add(bridgeGroup);
        bridgeCooldown = isNH ? 24 : 18;
      }
    }
  };

  HIGHWAY_CORRIDORS.forEach((route) => {
    const segs = 140;
    const { mesh, curve } = buildTerrainRibbon(route.points, 1.18, 0.09, nhMat, segs, 'road');
    group.add(mesh);
    roadCurves.push(curve);
    nhCurves.push(curve);

    const { mesh: stripe } = buildTerrainRibbon(route.points, 0.09, 0.115, centerLineMat, segs, 'road');
    group.add(stripe);
    addBridgesForCurve(curve, true);
  });

  // Highway Streetlamps along NH-51 (2 instanced draw calls total, blooms at night/sunset)
  const lampPts = [];
  nhCurves.forEach((curve) => {
    const count = Math.max(8, Math.floor(curve.getLength() / 22));
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const hLen = Math.hypot(tan.x, tan.z) || 1;
      const side = i % 2 === 0 ? 1 : -1;
      const lx = pt.x + (-tan.z / hLen) * 1.45 * side;
      const lz = pt.z + (tan.x / hLen) * 1.45 * side;
      const ly = Math.max(0.2, getBankTerrainHeight(lx, lz)) + sampleBridgeLift(lx, lz);
      if (ly > 0.25) {
        lampPts.push({ x: lx, y: ly, z: lz, yaw: Math.atan2(tan.x, tan.z) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      }
    }
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  if (lampPts.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.55, 6);
    poleGeo.translate(0, 0.775, 0);
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.45,
      metalness: 0.7,
    });
    const bulbGeo = new THREE.BoxGeometry(0.22, 0.06, 0.12);
    bulbGeo.translate(0.14, 1.56, 0);

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPts.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPts.length);
    const lampDummy = new THREE.Object3D();
    lampPts.forEach((lp, idx) => {
      lampDummy.position.set(lp.x, lp.y, lp.z);
      lampDummy.rotation.set(0, lp.yaw, 0);
      lampDummy.scale.setScalar(1);
      lampDummy.updateMatrix();
      poleInst.setMatrixAt(idx, lampDummy.matrix);
      bulbInst.setMatrixAt(idx, lampDummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst, bulbInst);
  }

  DISTRICT_ROADS.forEach((pts) => {
    const { mesh, curve } = buildTerrainRibbon(pts, 0.72, 0.08, shMat, 65, 'road');
    group.add(mesh);
    roadCurves.push(curve);
    const { mesh: dStripe } = buildTerrainRibbon(pts, 0.055, 0.105, centerLineMat, 65, 'road');
    group.add(dStripe);
    addBridgesForCurve(curve, false);
  });

  // Rough unpaved dirt safari track leading from the outer highway to Velavadar Watchtower edge
  const dirtMat = new THREE.MeshStandardMaterial({
    color: '#a88e64',
    roughness: 0.96,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const { mesh: safariTrack } = buildTerrainRibbon(SAFARI_TRACK, 0.48, 0.07, dirtMat, 30, 'road');
  group.add(safariTrack);

  // Simple inner unpaved (kaccho) roads inside Bhavnagar & Palitana
  [
    { x: 102.9, z: -46.34, r: 9.5 },
    { x: -36.12, z: 57.12, r: 6.5 },
  ].forEach((zone) => {
    const { mesh: lane1 } = buildTerrainRibbon(
      [[zone.x - zone.r, zone.z], [zone.x, zone.z], [zone.x + zone.r, zone.z]],
      0.38,
      0.07,
      dirtMat,
      16,
      'road'
    );
    const { mesh: lane2 } = buildTerrainRibbon(
      [[zone.x, zone.z - zone.r], [zone.x, zone.z], [zone.x, zone.z + zone.r]],
      0.38,
      0.07,
      dirtMat,
      16,
      'road'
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

  // Moving 3D Bikes (3 distinct company/model styles: Sport, Cruiser, Commuter)
  const bikeModels = [
    { variant: 'sport', count: 4, colors: ['#f97316', '#22c55e', '#2563eb', '#dc2626'] },
    { variant: 'cruiser', count: 4, colors: ['#18181b', '#7f1d1d', '#334155', '#a16207'] },
    { variant: 'commuter', count: 4, colors: ['#0284c7', '#e2e8f0', '#b91c1c', '#0d9488'] },
  ];
  const bikeEntries = [];
  bikeModels.forEach((bm) => {
    const bGeo = createTrafficBikeGeometry(bm.variant);
    const bMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.35,
      metalness: 0.3,
    });
    const bInst = new THREE.InstancedMesh(bGeo, bMat, bm.count);
    bInst.castShadow = true;
    for (let j = 0; j < bm.count; j++) {
      bInst.setColorAt(j, cCol.set(bm.colors[j % bm.colors.length]));
      bikeEntries.push({
        inst: bInst,
        localIdx: j,
        color: bm.colors[j % bm.colors.length],
        variant: bm.variant,
      });
    }
    group.add(bInst);
  });

  // ==========================================
  // 2. MAJOR RIVERS (Animated Flowing Water) & SHETRUNJI DAM
  // ==========================================
  const riverMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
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
        float bank = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 deep = vec3(0.08, 0.39, 0.55);
        vec3 shallow = vec3(0.18, 0.56, 0.70);
        vec3 foam = vec3(0.82, 0.96, 1.0);
        vec3 col = mix(shallow, deep, bank);
        col = mix(col, foam, streak * 0.38 * bank);
        gl_FragColor = vec4(col, 0.72 + 0.22 * bank);
      }
    `,
  });
  // Gentle slow-flowing downstream water shader ("dhimu dhimu") after the dam
  const slowRiverMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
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
        float flow = vUv.y * 2.2 - uTime * 0.55;
        float ripple1 = sin(flow * 4.0 + sin(vUv.x * 8.0) * 1.1);
        float ripple2 = sin(flow * 6.5 - vUv.x * 10.0 + uTime * 0.3);
        float streak = smoothstep(0.55, 0.99, (ripple1 * 0.6 + ripple2 * 0.4) * 0.5 + 0.5);
        float bank = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 deep = vec3(0.08, 0.39, 0.55);
        vec3 shallow = vec3(0.16, 0.54, 0.68);
        vec3 foam = vec3(0.78, 0.94, 1.0);
        vec3 col = mix(shallow, deep, bank);
        col = mix(col, foam, streak * 0.28 * bank);
        gl_FragColor = vec4(col, 0.72 + 0.22 * bank);
      }
    `,
  });

  // Calm shimmering reservoir water shader for Shetrunji Dam Lake
  const damLakeMat = new THREE.ShaderMaterial({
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
        float w1 = sin(vUv.x * 0.55 + uTime * 0.7) * cos(vUv.y * 0.65 - uTime * 0.5);
        float w2 = sin((vUv.x + vUv.y) * 0.9 - uTime * 0.45);
        float glint = smoothstep(0.65, 1.0, (w1 + w2) * 0.5);
        vec3 base = vec3(0.09, 0.43, 0.61);
        vec3 highlight = vec3(0.24, 0.66, 0.82);
        vec3 col = mix(base, highlight, glint * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // 2a. Upstream Shatrunji River flowing INTO the western tail of Shetrunji Dam
  const shatrunjiUp = buildTerrainRibbon(SHETRUNJI_UPSTREAM, 2.0, -0.32, riverMat, 75, 'river');
  group.add(shatrunjiUp.mesh);

  // 2b. Realistic Elongated Shetrunji Dam Reservoir & Concrete Spillway Dam
  {
    const damGroup = new THREE.Group();
    const valleyY = 2.35;

    // Elongated reservoir shoreline (narrow west inlet -> wide east basin against dam wall)
    // Local coords centered around (-52, 77.5): x = east-west, y = north-south (rotated -PI/2)
    const lakeShape = new THREE.Shape();
    lakeShape.moveTo(-15.5, -1.6);
    lakeShape.quadraticCurveTo(-9.5, -3.2, -3.5, -4.6);
    lakeShape.quadraticCurveTo(3.5, -6.2, 11.8, -6.8);
    lakeShape.lineTo(12.6, 7.2);
    lakeShape.quadraticCurveTo(4.0, 6.8, -3.0, 5.2);
    lakeShape.quadraticCurveTo(-9.5, 3.6, -15.5, 1.6);
    lakeShape.closePath();

    const bankGeo = new THREE.ShapeGeometry(lakeShape, 24);
    bankGeo.rotateX(Math.PI / 2);
    const bankMesh = new THREE.Mesh(
      bankGeo,
      new THREE.MeshStandardMaterial({ color: '#c4b183', roughness: 0.92, side: THREE.DoubleSide })
    );
    bankMesh.scale.set(1.08, 1, 1.12);
    bankMesh.position.set(-52.0, valleyY + 0.08, 77.5);
    damGroup.add(bankMesh);

    const lakeGeo = new THREE.ShapeGeometry(lakeShape, 24);
    lakeGeo.rotateX(Math.PI / 2);
    const damLake = new THREE.Mesh(lakeGeo, damLakeMat);
    damLake.position.set(-52.0, valleyY + 0.24, 77.5);
    damGroup.add(damLake);

    // Concrete Dam Wall & Spillway Gates right at the eastern outlet (-39.4, 77.8)
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78 });
    const darkConcreteMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.82 });
    const gateMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.4 });

    const wallGroup = new THREE.Group();
    wallGroup.position.set(-39.4, valleyY, 77.8);
    wallGroup.rotation.y = -0.14; // Angled slightly toward downstream SE curve

    // Main dam masonry body + abutment wings
    const damBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 15.8), concreteMat);
    damBody.position.set(0, 1.05, 0);
    damBody.castShadow = true;
    damBody.receiveShadow = true;
    wallGroup.add(damBody);

    // Top road/walkway deck & railings along dam crest
    const crestDeck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.28, 16.4), darkConcreteMat);
    crestDeck.position.set(0, 2.22, 0);
    wallGroup.add(crestDeck);

    // 6 Spillway Gates + Concrete Piers + Gentle Slow Water Trickle ("dhimu dhimu")
    const gateCount = 6;
    const spillwayFlowMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    for (let g = 0; g <= gateCount; g++) {
      const gz = -5.4 + g * 1.8;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.55, 0.42), darkConcreteMat);
      pier.position.set(0.15, 1.25, gz);
      pier.castShadow = true;
      wallGroup.add(pier);

      if (g < gateCount) {
        const gateCenterZ = gz + 0.9;
        // Steel sluice gate
        const gate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 1.32), gateMat);
        gate.position.set(0.95, 1.35, gateCenterZ);
        wallGroup.add(gate);

        // Gentle slow water cascade through each gate
        const trickle = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.6), spillwayFlowMat);
        trickle.rotation.y = Math.PI / 2;
        trickle.rotation.z = -0.45;
        trickle.position.set(1.45, 0.72, gateCenterZ);
        wallGroup.add(trickle);
      }
    }

    // Soft white foam apron at the foot of the spillway feeding downstream river
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 11.2),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(2.1, 0.24, 0);
    wallGroup.add(apron);

    damGroup.add(wallGroup);
    group.add(damGroup);

    // Dam wall colliders so player/vehicles cannot drive through the concrete dam
    for (let dz = -6.5; dz <= 6.5; dz += 2.6) {
      obstacles.push({ x: -39.4 - Math.sin(-0.14) * dz, z: 77.8 + Math.cos(-0.14) * dz, r: 1.35 });
    }
  }

  // 2c. Downstream Shatrunji River flowing gently ("dhimu dhimu") from Dam -> Talaja -> Gulf
  const shatrunjiDown = buildTerrainRibbon(SHETRUNJI_DOWNSTREAM, 1.7, -0.32, slowRiverMat, 130, 'river');
  group.add(shatrunjiDown.mesh);

  // Kalubhar River (Umrala -> Vallabhipur -> Gulf of Khambhat)
  const kalubhar = buildTerrainRibbon(RIVER_POLYLINES[1], 1.55, -0.32, riverMat, 110, 'river');
  group.add(kalubhar.mesh);

  // Ghelo River (Northern Bhal border, cleanly north of Velavadar sanctuary -> Gulf)
  const ghelo = buildTerrainRibbon(RIVER_POLYLINES[2], 1.4, -0.32, riverMat, 100, 'river');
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
      if (Math.hypot(tx + 36.12, tz - 57.12) < 10.2) continue; // keep out of Shatrunjaya Temple Fort
      if (Math.hypot(tx + 26.8, tz - 47.8) < 6.2) continue; // keep Shatrunjaya Ghat & Taleti clear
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
      obstacles.push({ x: tx, z: tz, r: 0.55 * sc });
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
    obstacles.push({ x: ax, z: az, r: 0.55 * sc });
    aIdx++;
  }
  acTrunks.count = aIdx;
  acCanopies.count = aIdx;
  acTops.count = aIdx;
  group.add(acTrunks, acCanopies, acTops);

  // Animation helper for moving highway vehicles + live traffic colliders
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpNextTan = new THREE.Vector3();
  const carDummy = new THREE.Object3D();
  const trafficColliders = [
    ...Array.from({ length: carCount }, (_, i) => ({
      x: 0,
      z: 0,
      r: 0.95,
      idx: i,
      vehicleType: 'car',
      yaw: 0,
      color: carColors[i % carColors.length],
      hijackedUntil: 0,
    })),
    ...bikeEntries.map((be, bi) => ({
      x: 0,
      z: 0,
      r: 0.65,
      idx: carCount + bi,
      vehicleType: 'bike',
      yaw: 0,
      color: be.color,
      hijackedUntil: 0,
    })),
  ];

  return {
    obstacles,
    trafficColliders,
    update(time) {
      riverMat.uniforms.uTime.value = time;
      slowRiverMat.uniforms.uTime.value = time;
      damLakeMat.uniforms.uTime.value = time;
      const nowMs = performance.now();
      for (let i = 0; i < carCount; i++) {
        const tc = trafficColliders[i];
        if (tc.hijackedUntil > nowMs) {
          carDummy.position.set(0, -50, 0);
          carDummy.scale.setScalar(0.001);
          carDummy.updateMatrix();
          cars.setMatrixAt(i, carDummy.matrix);
          tc.x = 9999;
          tc.z = 9999;
          continue;
        }
        const curve = nhCurves[i % nhCurves.length]; // Animate along real NH corridors
        const speed = 0.011 + (i % 3) * 0.004;
        const dir = i % 2 === 0 ? 1 : -1;
        let t = (time * speed * dir + i / carCount) % 1;
        if (t < 0) t += 1;
        curve.getPointAt(t, tmpPos);
        curve.getTangentAt(t, tmpTan);
        const hLen = Math.hypot(tmpTan.x, tmpTan.z) || 1;
        const laneX = (-tmpTan.z / hLen) * 0.48 * dir;
        const laneZ = (tmpTan.x / hLen) * 0.48 * dir;
        const cx = tmpPos.x + laneX;
        const cz = tmpPos.z + laneZ;
        const roadY = Math.max(0.18, getBankTerrainHeight(cx, cz)) + sampleBridgeLift(cx, cz) + 0.095;
        const yawNow = Math.atan2(tmpTan.x * dir, tmpTan.z * dir);
        carDummy.position.set(cx, roadY, cz);
        carDummy.scale.setScalar(1);
        carDummy.rotation.set(0, yawNow, 0);
        carDummy.updateMatrix();
        cars.setMatrixAt(i, carDummy.matrix);
        tc.x = cx;
        tc.z = cz;
        tc.yaw = yawNow;
      }
      cars.instanceMatrix.needsUpdate = true;

      // Animate all 12 highway & district bikes in proper left/right lanes
      for (let bi = 0; bi < bikeEntries.length; bi++) {
        const be = bikeEntries[bi];
        const tc = trafficColliders[carCount + bi];
        if (tc.hijackedUntil > nowMs) {
          carDummy.position.set(0, -50, 0);
          carDummy.scale.setScalar(0.001);
          carDummy.updateMatrix();
          be.inst.setMatrixAt(be.localIdx, carDummy.matrix);
          tc.x = 9999;
          tc.z = 9999;
          continue;
        }
        const curve = roadCurves[(bi * 2 + 1) % roadCurves.length];
        const speed = 0.014 + (bi % 3) * 0.004;
        const dir = bi % 2 === 0 ? 1 : -1;
        let t = (time * speed * dir + (bi + 0.35) / bikeEntries.length) % 1;
        if (t < 0) t += 1;
        curve.getPointAt(t, tmpPos);
        curve.getTangentAt(t, tmpTan);
        const hLen = Math.hypot(tmpTan.x, tmpTan.z) || 1;
        const laneOffset = (bi * 2 + 1) % roadCurves.length < nhCurves.length ? 0.56 : 0.32;
        const laneX = (-tmpTan.z / hLen) * laneOffset * dir;
        const laneZ = (tmpTan.x / hLen) * laneOffset * dir;
        const bx = tmpPos.x + laneX;
        const bz = tmpPos.z + laneZ;
        const roadY = Math.max(0.18, getBankTerrainHeight(bx, bz)) + sampleBridgeLift(bx, bz) + 0.095;
        let nextT = (t + 0.012 * dir) % 1;
        if (nextT < 0) nextT += 1;
        curve.getTangentAt(nextT, tmpNextTan);
        const yawNow = Math.atan2(tmpTan.x * dir, tmpTan.z * dir);
        const yawNext = Math.atan2(tmpNextTan.x * dir, tmpNextTan.z * dir);
        const turnDelta = Math.atan2(Math.sin(yawNext - yawNow), Math.cos(yawNext - yawNow));
        const lean = Math.max(-0.26, Math.min(0.26, -turnDelta * 2.2));
        carDummy.position.set(bx, roadY, bz);
        carDummy.scale.setScalar(1);
        carDummy.rotation.set(0, yawNow, lean, 'YXZ');
        carDummy.updateMatrix();
        be.inst.setMatrixAt(be.localIdx, carDummy.matrix);
        tc.x = bx;
        tc.z = bz;
        tc.yaw = yawNow;
      }
      for (let bi = 0; bi < bikeEntries.length; bi += 4) {
        bikeEntries[bi].inst.instanceMatrix.needsUpdate = true;
      }
    },
    setTimeOfDay(mode) {
      lampBulbMat.emissiveIntensity = mode === 'night' ? 2.6 : mode === 'sunset' ? 1.5 : 0.15;
    },
  };
}
