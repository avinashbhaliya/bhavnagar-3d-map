import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getCoastX, getTerrainHeight } from './terrain.js';
import { getLakeWaterAt, getRiverFlowAt, getRoadSurfaceOffset, getShatrunjayaSurfaceOffset } from './placementCheck.js';
import { getSilkPBR } from './pbrTextures.js';

/**
 * Populates towns, beaches, temples, and ports across Bhavnagar district
 * with organic Male & Female 3D NPCs using InstancedMesh.
 */
export function createPeople(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const hubs = [
    { x: 144.0, z: 14.0, r: 7, count: 6 },     // Koliyak / Nishkalank road & shore
    { x: 121.0, z: -32.0, r: 9, count: 8 },    // Bhavnagar Coastal Road
    { x: 102.9, z: -46.34, r: 14, count: 18 }, // Bhavnagar City & Takhteshwar
    { x: 84.0, z: -54.6, r: 6.5, count: 6 },   // Bortalav Lake swimmers & shore visitors
    { x: -36.12, z: 57.12, r: 5.5, count: 6 },  // Shatrunjaya summit temple courtyard pilgrims
    { x: -26.8, z: 47.8, r: 1.2, count: 6, isGhat: true }, // Shatrunjaya Ghat staircase pilgrims
    { x: -18.5, z: 35.5, r: 9, count: 8 },    // Palitana Taleti town
    { x: -63.84, z: 238.84, r: 13, count: 14 }, // Mahuva City
    { x: -56.0, z: 249.0, r: 8, count: 8 },    // Mahuva Bhavani Beach
    { x: 51.1, z: 128.94, r: 10, count: 8 },   // Talaja
    { x: 21.7, z: -26.6, r: 10, count: 8 },    // Sihor
    { x: 156.0, z: -12.74, r: 8, count: 6 },   // Ghogha Port
    { x: -5.6, z: -120.4, r: 9, count: 6 },    // Vallabhipur
    { x: -67.2, z: -64.4, r: 9, count: 6 },    // Umrala
    { x: -140.42, z: 48.58, r: 9, count: 6 },  // Gariadhar
    { x: -114.94, z: 120.54, r: 9, count: 6 }, // Jesar
  ];

  let seed = 7717;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const males = [];
  const females = [];
  const maleShirts = ['#2563eb', '#0d9488', '#334155', '#ea580c', '#e2e8f0', '#4f46e5', '#15803d'];
  const femaleKurtis = ['#ec4899', '#db2777', '#a855f7', '#f43f5e', '#14b8a6', '#f59e0b', '#fb7185'];
  const pantPalette = ['#0f172a', '#1e3a8a', '#1e293b', '#334155', '#3f2e21'];
  const skinPalette = ['#c68642', '#d2996c', '#8d5524', '#b87a4b'];
  const hairPalette = ['#0f172a', '#1c1917', '#292524'];

  let idxCounter = 0;
  for (const hub of hubs) {
    for (let i = 0; i < hub.count; i++) {
      const ang = rnd() * Math.PI * 2;
      const dist = 1.5 + Math.sqrt(rnd()) * hub.r;
      const bx = hub.x + Math.cos(ang) * dist;
      const bz = hub.z + Math.sin(ang) * dist;
      if (bx > getCoastX(bz) - 1.5) continue;
      if (getTerrainHeight(bx, bz) < 0.25) continue;

      const isFemale = idxCounter % 2 === 1;
      idxCounter++;
      const person = {
        baseX: hub.isGhat ? -26.8 : bx,
        baseZ: hub.isGhat ? 47.8 : bz,
        rx: hub.isGhat ? 4.2 : 1.5 + rnd() * 2.8,
        rz: hub.isGhat ? -4.2 : 1.5 + rnd() * 2.8,
        isGhat: Boolean(hub.isGhat),
        speed: hub.isGhat ? 0.28 + rnd() * 0.14 : 0.4 + rnd() * 0.48,
        phase: rnd() * Math.PI * 2,
        scale: (0.9 + rnd() * 0.16) * (isFemale ? 0.54 : 0.57),
        top: isFemale
          ? femaleKurtis[(rnd() * femaleKurtis.length) | 0]
          : maleShirts[(rnd() * maleShirts.length) | 0],
        pant: pantPalette[(rnd() * pantPalette.length) | 0],
        skin: skinPalette[(rnd() * skinPalette.length) | 0],
        hair: hairPalette[(rnd() * hairPalette.length) | 0],
      };
      if (isFemale) females.push(person);
      else males.push(person);
    }
  }

  // Smooth sculpted LatheGeometry torsos (natural sloped shoulders -> tapered waist, no blocky rims)
  const makeTorsoGeo = (shoulderR, waistR, h) => {
    const half = h * 0.5;
    const pts = [
      new THREE.Vector2(0, half),
      new THREE.Vector2(0.06, half),
      new THREE.Vector2(shoulderR * 0.8, half - 0.03),
      new THREE.Vector2(shoulderR, half - 0.09),
      new THREE.Vector2(shoulderR * 0.9, 0),
      new THREE.Vector2(waistR, -half + 0.06),
      new THREE.Vector2(waistR * 1.04, -half),
      new THREE.Vector2(0, -half),
    ];
    const g = new THREE.LatheGeometry(pts, 16);
    g.scale(1.14, 1, 0.68);
    return g;
  };
  const maleTorsoGeo = makeTorsoGeo(0.195, 0.145, 0.52);
  const femaleTorsoGeo = makeTorsoGeo(0.16, 0.125, 0.44);
  const skirtGeo = new THREE.CylinderGeometry(0.135, 0.23, 0.42, 14);
  skirtGeo.scale(1.1, 1, 0.85);
  const hipGeo = new THREE.CylinderGeometry(0.15, 0.155, 0.18, 12);
  hipGeo.scale(1.1, 1, 0.7);

  const headGeo = new THREE.SphereGeometry(0.132, 16, 14);
  headGeo.scale(0.89, 1.07, 0.95);
  const hairCapGeo = new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairCapGeo.scale(0.9, 1.04, 0.98);
  const longHairGeo = new THREE.CapsuleGeometry(0.085, 0.28, 4, 8);
  longHairGeo.scale(1.25, 1, 0.55);

  const legGeo = new THREE.CapsuleGeometry(0.055, 0.54, 5, 10);
  const armGeo = new THREE.CapsuleGeometry(0.042, 0.44, 5, 10);
  const sleeveGeo = new THREE.CapsuleGeometry(0.056, 0.1, 4, 8);
  const neckGeo = new THREE.CylinderGeometry(0.05, 0.062, 0.14, 10);
  const noseGeo = new THREE.SphereGeometry(0.02, 6, 6);
  noseGeo.scale(0.8, 1.15, 1.1);
  const eyeL = new THREE.SphereGeometry(0.015, 6, 6);
  eyeL.translate(-0.042, 0.02, 0.118);
  const eyeR = new THREE.SphereGeometry(0.015, 6, 6);
  eyeR.translate(0.042, 0.02, 0.118);
  const smileGeo = new THREE.BoxGeometry(0.044, 0.01, 0.012);
  smileGeo.translate(0, -0.048, 0.118);
  const faceDetailGeo = mergeGeometries([eyeL, eyeR, smileGeo]);

  // Tiny gold beads necklace, pendant & jhumka earrings for female characters
  const beadParts = [];
  for (let b = 0; b < 9; b++) {
    const a = -1.15 + (b / 8) * 2.3;
    const bead = new THREE.SphereGeometry(0.014, 6, 6);
    bead.translate(Math.sin(a) * 0.105, 1.26 - Math.cos(a) * 0.045, Math.cos(a) * 0.085);
    beadParts.push(bead);
  }
  const pendant = new THREE.SphereGeometry(0.022, 8, 8);
  pendant.scale(1, 1.3, 0.65);
  pendant.translate(0, 1.205, 0.095);
  beadParts.push(pendant);
  for (const ex of [-0.118, 0.118]) {
    const jhumka = new THREE.SphereGeometry(0.018, 6, 6);
    jhumka.scale(0.8, 1.4, 0.8);
    jhumka.translate(ex, 1.43, 0.01);
    beadParts.push(jhumka);
  }
  const femaleGoldGeo = mergeGeometries(beadParts);

  const silkPBR = getSilkPBR();
  const makeSilkMat = () =>
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      normalMap: silkPBR.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: silkPBR.roughnessMap,
      roughness: 0.34,
      metalness: 0.12,
    });
  const makeSkinMat = () =>
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.5,
      metalness: 0.0,
      emissive: new THREE.Color('#3b1508'),
      emissiveIntensity: 0.14,
    });
  const goldJewelryMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    metalness: 0.92,
    roughness: 0.18,
    emissive: new THREE.Color('#b45309'),
    emissiveIntensity: 0.18,
  });

  const makeGroup = (list, isFemale) => {
    const n = list.length;
    const mat = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
    const torsos = new THREE.InstancedMesh(isFemale ? femaleTorsoGeo : maleTorsoGeo, makeSilkMat(), n);
    const lowers = new THREE.InstancedMesh(isFemale ? skirtGeo : hipGeo, isFemale ? makeSilkMat() : mat(), n);
    const heads = new THREE.InstancedMesh(headGeo, makeSkinMat(), n);
    const hairs = new THREE.InstancedMesh(hairCapGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), n);
    const backHairs = isFemale
      ? new THREE.InstancedMesh(longHairGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), n)
      : null;
    const goldJewels = isFemale ? new THREE.InstancedMesh(femaleGoldGeo, goldJewelryMat, n) : null;
    const leftLegs = new THREE.InstancedMesh(legGeo, mat(), n);
    const rightLegs = new THREE.InstancedMesh(legGeo, mat(), n);
    const leftArms = new THREE.InstancedMesh(armGeo, makeSkinMat(), n);
    const rightArms = new THREE.InstancedMesh(armGeo, makeSkinMat(), n);
    const leftSleeves = new THREE.InstancedMesh(sleeveGeo, makeSilkMat(), n);
    const rightSleeves = new THREE.InstancedMesh(sleeveGeo, makeSilkMat(), n);
    const necks = new THREE.InstancedMesh(neckGeo, makeSkinMat(), n);
    const noses = new THREE.InstancedMesh(noseGeo, makeSkinMat(), n);
    const faces = new THREE.InstancedMesh(
      faceDetailGeo,
      new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.4 }),
      n
    );

    torsos.castShadow = true;
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      torsos.setColorAt(i, col.set(list[i].top));
      lowers.setColorAt(i, col.set(isFemale ? list[i].top : list[i].pant));
      heads.setColorAt(i, col.set(list[i].skin));
      necks.setColorAt(i, col.set(list[i].skin));
      noses.setColorAt(i, col.set(list[i].skin));
      hairs.setColorAt(i, col.set(list[i].hair));
      if (backHairs) backHairs.setColorAt(i, col.set(list[i].hair));
      leftLegs.setColorAt(i, col.set(list[i].pant));
      rightLegs.setColorAt(i, col.set(list[i].pant));
      leftArms.setColorAt(i, col.set(list[i].skin));
      rightArms.setColorAt(i, col.set(list[i].skin));
      leftSleeves.setColorAt(i, col.set(list[i].top));
      rightSleeves.setColorAt(i, col.set(list[i].top));
    }
    group.add(
      torsos,
      lowers,
      heads,
      necks,
      noses,
      faces,
      hairs,
      leftLegs,
      rightLegs,
      leftArms,
      rightArms,
      leftSleeves,
      rightSleeves
    );
    if (backHairs) group.add(backHairs);
    if (goldJewels) group.add(goldJewels);
    return {
      list,
      isFemale,
      torsos,
      lowers,
      heads,
      necks,
      noses,
      faces,
      hairs,
      backHairs,
      goldJewels,
      leftLegs,
      rightLegs,
      leftArms,
      rightArms,
      leftSleeves,
      rightSleeves,
    };
  };

  const maleSet = makeGroup(males, false);
  const femaleSet = makeGroup(females, true);

  const dummy = new THREE.Object3D();
  let obstacles = [];

  const launchPerson = (p, vx, vz, speed, hitX, hitZ) => {
    const dx = p.x - hitX;
    const dz = p.z - hitZ;
    const d = Math.hypot(dx, dz) || 1;
    const spd = Math.max(4, Math.abs(speed));
    const vLen = Math.hypot(vx, vz) || 1;
    const dirX = (dx / d) * 0.55 + (vx / vLen) * 0.45;
    const dirZ = (dz / d) * 0.55 + (vz / vLen) * 0.45;
    const nLen = Math.hypot(dirX, dirZ) || 1;
    const launchH = Math.min(30, Math.max(10, spd * 1.75));
    p.knocked = true;
    p.kx = p.x;
    p.kz = p.z;
    p.ky = 0.05;
    p.kvx = (dirX / nLen) * launchH;
    p.kvz = (dirZ / nLen) * launchH;
    p.kvy = Math.min(15, Math.max(6.2, spd * 0.78));
    p.kTime = 0;
    p.kCooldown = 3.6;
    p.kYaw = Math.atan2(p.kvx, p.kvz);
  };

  const updateSet = (set, time, dt, trafficColliders, camPos) => {
    const {
      list,
      isFemale,
      torsos,
      lowers,
      heads,
      necks,
      noses,
      faces,
      hairs,
      backHairs,
      goldJewels,
      leftLegs,
      rightLegs,
      leftArms,
      rightArms,
      leftSleeves,
      rightSleeves,
    } = set;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.kCooldown > 0) p.kCooldown = Math.max(0, p.kCooldown - dt);

      if (p.inited && !p.knocked && camPos) {
        const cdx = p.baseX - camPos.x;
        const cdz = p.baseZ - camPos.z;
        if (cdx * cdx + cdz * cdz > 75 * 75) continue;
      }
      p.inited = true;

      if (p.knocked) {
        p.kTime += dt;
        p.kx += p.kvx * dt;
        p.kz += p.kvz * dt;
        p.kvy -= 22.0 * dt;
        p.ky += p.kvy * dt;
        if (p.ky <= 0) {
          if (p.kTime < 1.3 && Math.abs(p.kvy) > 2.4) {
            p.kvy = -p.kvy * 0.36;
            p.kvx *= 0.56;
            p.kvz *= 0.56;
            p.ky = 0.01;
          } else {
            p.ky = 0;
            p.kvx *= 0.86;
            p.kvz *= 0.86;
          }
        }
        if (p.kTime > 3.2) {
          p.knocked = false;
        }
        p.x = p.kx;
        p.z = p.kz;
        const groundY = Math.max(0.25, getTerrainHeight(p.kx, p.kz)) + getRoadSurfaceOffset(p.kx, p.kz);
        const py = groundY + p.ky;
        const sc = p.scale;
        const spin = p.ky > 0.08 ? p.kTime * 8.5 : Math.PI * 0.48;
        const yaw = p.kYaw || 0;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);

        const setRag = (inst, ox, oy, oz, rx = spin, rz = spin * 0.4) => {
          dummy.position.set(p.kx + ox * sc, py + oy * sc, p.kz + oz * sc);
          dummy.rotation.set(rx, yaw, rz);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        };
        setRag(torsos, 0, 0.72, 0);
        setRag(lowers, -sinY * 0.12, 0.55, -cosY * 0.12);
        setRag(heads, sinY * 0.18, 0.92, cosY * 0.18);
        setRag(necks, sinY * 0.13, 0.84, cosY * 0.13);
        setRag(noses, sinY * 0.2, 0.91, cosY * 0.2);
        setRag(faces, sinY * 0.18, 0.92, cosY * 0.18);
        setRag(hairs, sinY * 0.18, 0.94, cosY * 0.18);
        if (backHairs) setRag(backHairs, sinY * 0.1, 0.86, cosY * 0.1);
        if (goldJewels) setRag(goldJewels, 0, 0.15, 0);
        setRag(leftLegs, cosY * 0.12, 0.35, -sinY * 0.12, spin + 0.6);
        setRag(rightLegs, -cosY * 0.12, 0.35, sinY * 0.12, spin - 0.6);
        setRag(leftArms, cosY * 0.24, 0.76, -sinY * 0.24, spin - 0.9);
        setRag(rightArms, -cosY * 0.24, 0.76, sinY * 0.24, spin + 0.9);
        setRag(leftSleeves, cosY * 0.21, 0.78, -sinY * 0.21, spin - 0.7);
        setRag(rightSleeves, -cosY * 0.21, 0.78, sinY * 0.21, spin + 0.7);
        continue;
      }
      const t = time * p.speed + p.phase;
      let px = p.baseX + Math.sin(t) * p.rx;
      let pz = p.baseZ + (p.isGhat ? Math.sin(t) * p.rz : Math.cos(t * 0.85) * p.rz);
      const dx = Math.cos(t) * p.rx * p.speed;
      const dz = p.isGhat ? Math.cos(t) * p.rz * p.speed : -Math.sin(t * 0.85) * p.rz * p.speed * 0.85;
      const yaw = Math.atan2(dx, dz);

      const npcR = 0.28;
      const localObs = p.localObstacles || obstacles;
      for (let k = 0; k < localObs.length; k++) {
        const ob = localObs[k];
        const ox = px - ob.x;
        const oz = pz - ob.z;
        const minDist = ob.r + npcR;
        const d2 = ox * ox + oz * oz;
        if (d2 < minDist * minDist) {
          const d = Math.sqrt(d2) || 0.001;
          const push = minDist - d;
          px += (ox / d) * push;
          pz += (oz / d) * push;
        }
      }

      const roadOff = getRoadSurfaceOffset(px, pz);
      const lakeInfo = getLakeWaterAt(px, pz);
      const riverFlow = getRiverFlowAt(px, pz);
      const inWater = roadOff === 0 && (lakeInfo.inLake || riverFlow.dist < 1.85);

      const py =
        Math.max(0.25, getTerrainHeight(px, pz)) +
        roadOff +
        getShatrunjayaSurfaceOffset(px, pz);
      p.x = px;
      p.z = pz;

      // Traffic cars & bikes also knock NPCs away on impact
      if (trafficColliders && p.kCooldown <= 0 && !inWater) {
        for (let c = 0; c < trafficColliders.length; c++) {
          const tc = trafficColliders[c];
          const hr = (tc.r || 0.55) + 0.25;
          const dx = px - tc.x;
          const dz = pz - tc.z;
          if (dx * dx + dz * dz < hr * hr) {
            const ty = tc.yaw || 0;
            launchPerson(p, Math.sin(ty), Math.cos(ty), 11, tc.x, tc.z);
            break;
          }
        }
        if (p.knocked) continue;
      }
      const stride = Math.sin(t * 8.5) * 0.4;
      const bob = Math.abs(Math.sin(t * 8.5)) * 0.035;
      const sc = p.scale;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      if (inWater) {
        const swimY = (lakeInfo.inLake ? lakeInfo.waterY - 0.08 : py - 0.12) + Math.sin(t * 5.0) * 0.025;
        const pitch = 1.22;
        const swimKick = Math.sin(t * 9.5) * 0.55;

        // Torso & Hips horizontal on water surface
        dummy.position.set(px + sinY * 0.25 * sc, swimY + 0.04 * sc, pz + cosY * 0.25 * sc);
        dummy.rotation.set(pitch, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        torsos.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px, swimY, pz);
        dummy.rotation.set(pitch, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        lowers.setMatrixAt(i, dummy.matrix);

        // Head lifted above water
        dummy.position.set(px + sinY * 0.64 * sc, swimY + 0.2 * sc, pz + cosY * 0.64 * sc);
        dummy.rotation.set(0.22, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
        noses.setMatrixAt(i, dummy.matrix);
        faces.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px + sinY * 0.52 * sc, swimY + 0.14 * sc, pz + cosY * 0.52 * sc);
        dummy.rotation.set(1.0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        necks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px + sinY * 0.64 * sc, swimY + 0.22 * sc, pz + cosY * 0.64 * sc);
        dummy.rotation.set(0.05, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hairs.setMatrixAt(i, dummy.matrix);

        if (backHairs) {
          dummy.position.set(px + sinY * 0.52 * sc, swimY + 0.16 * sc, pz + cosY * 0.52 * sc);
          dummy.rotation.set(0.9, yaw, 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          backHairs.setMatrixAt(i, dummy.matrix);
        }
        if (goldJewels) {
          dummy.position.set(px + sinY * 0.35 * sc, swimY - 0.55 * sc, pz + cosY * 0.35 * sc);
          dummy.rotation.set(0.22, yaw, 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          goldJewels.setMatrixAt(i, dummy.matrix);
        }

        // Kicking legs behind
        const legX = cosY * 0.09 * sc;
        const legZ = -sinY * 0.09 * sc;
        dummy.position.set(px - sinY * 0.28 * sc + legX, swimY - 0.02 * sc, pz - cosY * 0.28 * sc + legZ);
        dummy.rotation.set(pitch + swimKick, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leftLegs.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px - sinY * 0.28 * sc - legX, swimY - 0.02 * sc, pz - cosY * 0.28 * sc - legZ);
        dummy.rotation.set(pitch - swimKick, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        rightLegs.setMatrixAt(i, dummy.matrix);

        // Paddling arms forward
        const armOffset = (isFemale ? 0.175 : 0.205) * sc;
        const armX = cosY * armOffset;
        const armZ = -sinY * armOffset;
        dummy.position.set(px + sinY * 0.44 * sc + armX, swimY + 0.06 * sc, pz + cosY * 0.44 * sc + armZ);
        dummy.rotation.set(pitch - 1.15 + swimKick * 1.35, yaw, 0.2);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leftArms.setMatrixAt(i, dummy.matrix);
        leftSleeves.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px + sinY * 0.44 * sc - armX, swimY + 0.06 * sc, pz + cosY * 0.44 * sc - armZ);
        dummy.rotation.set(pitch - 1.15 - swimKick * 1.35, yaw, -0.2);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        rightArms.setMatrixAt(i, dummy.matrix);
        rightSleeves.setMatrixAt(i, dummy.matrix);
        continue;
      }

      // Walking weight transfer (lateral sway, pelvic roll, counter-twist) + natural arm swing
      const walkSin = Math.sin(t * 8.5);
      const walkCos = Math.cos(t * 8.5);
      const swayX = cosY * walkSin * 0.024 * sc;
      const swayZ = -sinY * walkSin * 0.024 * sc;
      const torsoTwist = -walkSin * 0.075;
      const torsoRoll = walkCos * 0.04;

      // Torso
      dummy.position.set(px + swayX, py + (1.06 + bob) * sc, pz + swayZ);
      dummy.rotation.set(0.05, yaw + torsoTwist, torsoRoll);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      torsos.setMatrixAt(i, dummy.matrix);

      // Kurti skirt (female) or hips/shorts (male)
      dummy.position.set(px + swayX * 1.1, py + ((isFemale ? 0.74 : 0.78) + bob) * sc, pz + swayZ * 1.1);
      dummy.rotation.set(0, yaw, -torsoRoll * 0.8);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      lowers.setMatrixAt(i, dummy.matrix);

      // Head, Neck, Nose, Eyes/Smile & Hair
      dummy.position.set(px + swayX * 0.7, py + (1.33 + bob) * sc, pz + swayZ * 0.7);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      necks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + swayX * 0.7, py + (1.48 + bob) * sc, pz + swayZ * 0.7);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
      faces.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + swayX * 0.7 + sinY * 0.125 * sc, py + (1.465 + bob) * sc, pz + swayZ * 0.7 + cosY * 0.125 * sc);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      noses.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + swayX * 0.7, py + (1.5 + bob) * sc, pz + swayZ * 0.7);
      dummy.rotation.set(-0.18, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      hairs.setMatrixAt(i, dummy.matrix);

      if (backHairs) {
        dummy.position.set(px + swayX * 0.7 - sinY * 0.11 * sc, py + (1.34 + bob) * sc, pz + swayZ * 0.7 - cosY * 0.11 * sc);
        dummy.rotation.set(0.12, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        backHairs.setMatrixAt(i, dummy.matrix);
      }

      if (goldJewels) {
        dummy.position.set(px + swayX * 0.85, py + bob * sc, pz + swayZ * 0.85);
        dummy.rotation.set(0, yaw + torsoTwist * 0.5, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        goldJewels.setMatrixAt(i, dummy.matrix);
      }

      // Legs
      const legX = cosY * 0.09 * sc;
      const legZ = -sinY * 0.09 * sc;
      dummy.position.set(px + legX + swayX * 0.5, py + 0.36 * sc, pz + legZ + swayZ * 0.5);
      dummy.rotation.set(stride, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      leftLegs.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px - legX + swayX * 0.5, py + 0.36 * sc, pz - legZ + swayZ * 0.5);
      dummy.rotation.set(-stride, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      rightLegs.setMatrixAt(i, dummy.matrix);

      // Natural opposite-phase arm swing tucked into sloped shoulders
      const armOffset = (isFemale ? 0.175 : 0.205) * sc;
      const armX = cosY * armOffset;
      const armZ = -sinY * armOffset;
      dummy.position.set(px + armX + swayX, py + (1.02 + bob) * sc, pz + armZ + swayZ);
      dummy.rotation.set(-stride * 0.95, yaw, 0.09 + Math.max(0, -walkSin) * 0.04);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      leftArms.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + armX + swayX, py + (1.17 + bob) * sc, pz + armZ + swayZ);
      dummy.rotation.set(-stride * 0.95, yaw, 0.09 + Math.max(0, -walkSin) * 0.04);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      leftSleeves.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px - armX + swayX, py + (1.02 + bob) * sc, pz - armZ + swayZ);
      dummy.rotation.set(stride * 0.95, yaw, -0.09 - Math.max(0, walkSin) * 0.04);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      rightArms.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px - armX + swayX, py + (1.17 + bob) * sc, pz - armZ + swayZ);
      dummy.rotation.set(stride * 0.95, yaw, -0.09 - Math.max(0, walkSin) * 0.04);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      rightSleeves.setMatrixAt(i, dummy.matrix);
    }

    torsos.instanceMatrix.needsUpdate = true;
    lowers.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    necks.instanceMatrix.needsUpdate = true;
    noses.instanceMatrix.needsUpdate = true;
    faces.instanceMatrix.needsUpdate = true;
    hairs.instanceMatrix.needsUpdate = true;
    if (backHairs) backHairs.instanceMatrix.needsUpdate = true;
    if (goldJewels) goldJewels.instanceMatrix.needsUpdate = true;
    leftLegs.instanceMatrix.needsUpdate = true;
    rightLegs.instanceMatrix.needsUpdate = true;
    leftArms.instanceMatrix.needsUpdate = true;
    rightArms.instanceMatrix.needsUpdate = true;
    leftSleeves.instanceMatrix.needsUpdate = true;
    rightSleeves.instanceMatrix.needsUpdate = true;
  };

  return {
    setObstacles(list) {
      obstacles = Array.isArray(list) ? list : [];
      const bindLocal = (arr) => {
        for (let i = 0; i < arr.length; i++) {
          const p = arr[i];
          const maxReach = Math.hypot(p.rx, p.rz) + 2.0;
          p.localObstacles = obstacles.filter(
            (ob) => Math.hypot(ob.x - p.baseX, ob.z - p.baseZ) <= maxReach + ob.r
          );
        }
      };
      bindLocal(maleSet.list);
      bindLocal(femaleSet.list);
    },
    hitByVehicle(vx, vz, speed, hitX, hitZ, hitRadius = 0.85) {
      let hit = false;
      const checkList = (list) => {
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p.kCooldown > 0) continue;
          const dx = p.x - hitX;
          const dz = p.z - hitZ;
          const minD = hitRadius + 0.35;
          if (dx * dx + dz * dz < minD * minD) {
            launchPerson(p, vx, vz, speed, hitX, hitZ);
            hit = true;
          }
        }
      };
      checkList(maleSet.list);
      checkList(femaleSet.list);
      return hit;
    },
    update(time, dt = 0.016, trafficColliders = null, camPos = null, camDist = 0) {
      const showPeople = camDist <= 210;
      if (group.visible !== showPeople) group.visible = showPeople;
      if (!showPeople) return;
      updateSet(maleSet, time, dt, trafficColliders, camPos);
      updateSet(femaleSet, time, dt, trafficColliders, camPos);
    },
  };
}
