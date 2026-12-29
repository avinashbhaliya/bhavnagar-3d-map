import * as THREE from 'three';
import { getCoastX, getTerrainHeight } from './terrain.js';
import { isClearForHouse, isOnRoadOrRiver } from './placementCheck.js';
import { createCityBuildingTextures, createHouseTextures } from './buildingTextures.js';
import { getSandstonePBR } from './pbrTextures.js';
import { PLACES } from '../data/bhavnagarData.js';
import { walkAudio } from '../utils/walkAudio.js';

function addShikhara(group, x, y, z, radius, height, mat, goldMat) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = radius * (1 - Math.pow(t, 1.3) * 0.84);
    pts.push(new THREE.Vector2(r, t * height));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), mat);
  body.position.set(x, y, z);
  body.castShadow = true;
  group.add(body);

  const amalaka = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, radius * 0.16, 12),
    goldMat
  );
  amalaka.position.set(x, y + height + radius * 0.06, z);
  group.add(amalaka);

  const kalash = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.16, radius * 0.55, 8), goldMat);
  kalash.position.set(x, y + height + radius * 0.35, z);
  group.add(kalash);
}

/**
 * Builds all 6 hero 3D landmarks and taluka town clusters across Bhavnagar district.
 */
export function createLandmarks(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const animatedAnimals = [];
  const animalColliders = [];
  const occupiedCoords = [];
  const wavingFlags = [];
  const obstacles = [
    { x: 102.9, z: -46.34, r: 3.1 },  // Takhteshwar Temple
    { x: 91.0, z: -42.0, r: 3.0 },    // Nilambag Palace
    { x: -36.12, z: 57.12, r: 2.9 },  // Shatrunjaya Central Adinath Temple (terrace & ghat remain walkable!)
    { x: 154.26, z: -12.74, r: 2.5 }, // Ghogha Terminal
    { x: 167.26, z: -14.34, r: 0.9 }, // Ghogha Lighthouse
    { x: 46.76, z: -162.82, r: 1.5 }, // Velavadar Watchtower
  ];
  let roroFerry = null;
  let alangYard = null;
  let lighthouseBeam = null;
  let nishDarshan = null;

  const cityTex = createCityBuildingTextures();
  const houseTex = createHouseTextures();

  const sandstonePBR = getSandstonePBR();
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#f5efe4', roughness: 0.48, metalness: 0.04 });
  const creamStoneMat = new THREE.MeshStandardMaterial({
    color: '#efe0c6',
    map: sandstonePBR.map,
    normalMap: sandstonePBR.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: sandstonePBR.roughnessMap,
    roughness: 0.76,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: '#dfbe8f',
    map: sandstonePBR.map,
    normalMap: sandstonePBR.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: sandstonePBR.roughnessMap,
    roughness: 0.82,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f7c843', metalness: 0.75, roughness: 0.25 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: '#ff7315', roughness: 0.6, side: THREE.DoubleSide });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#b5bac2', roughness: 0.85 });

  const bMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: cityTex.map,
    emissiveMap: cityTex.emissiveMap,
    emissive: new THREE.Color('#ffcf70'),
    emissiveIntensity: 0,
    roughness: 0.82,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: houseTex.wallMap,
    emissiveMap: houseTex.wallEmissive,
    emissive: new THREE.Color('#ffcf70'),
    emissiveIntensity: 0,
    roughness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: houseTex.roofMap,
    roughness: 0.8,
  });

  // ==========================================
  // 1. BHAVNAGAR CITY + TAKHTESHWAR TEMPLE
  // ==========================================
  {
    const cx = 102.9;
    const cz = -46.34;
    const cy = getTerrainHeight(cx, cz);

    // Takhteshwar Mahadev Temple on hillock
    const temple = new THREE.Group();
    temple.position.set(cx, cy, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.4, 5.5), marbleMat);
    plinth.position.y = 0.7;
    plinth.castShadow = true;
    temple.add(plinth);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 3.8), marbleMat);
    hall.position.y = 2.5;
    hall.castShadow = true;
    temple.add(hall);

    addShikhara(temple, 0, 3.6, 0, 1.6, 5.2, marbleMat, goldMat);

    // Flag pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), goldMat);
    pole.position.set(0, 9.8, 0);
    temple.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65, 8, 2), saffronMat);
    flag.position.set(0.65, 10.6, 0);
    temple.add(flag);
    wavingFlags.push({ mesh: flag, phase: 0.4 });
    root.add(temple);

    // Nilambag Palace (heritage sandstone building west of Takhteshwar)
    const nx = 91;
    const nz = -42;
    const ny = getTerrainHeight(nx, nz);
    const palace = new THREE.Group();
    palace.position.set(nx, ny, nz);
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.2, 3.5), sandstoneMat);
    pBase.position.y = 1.1;
    pBase.castShadow = true;
    palace.add(pBase);
    const pDome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), sandstoneMat);
    pDome.position.y = 2.2;
    palace.add(pDome);
    root.add(palace);

    // Urban City Blocks (InstancedMesh with multi-story windows & doorways)
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    bGeo.translate(0, 0.5, 0);
    const cityBlocks = new THREE.InstancedMesh(bGeo, bMat, 170);
    cityBlocks.castShadow = true;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const palette = ['#f0e6d2', '#e0d3bc', '#cfd9e2', '#e8c9a8', '#f5f1ea'];
    let count = 0;
    let s = 42;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

    const placedCityHouses = [
      [cx, cz],
      [nx, nz],
    ];
    for (let i = 0; i < 420 && count < 170; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 5.5 + Math.sqrt(rnd()) * 17;
      const bx = cx + Math.cos(ang) * rad;
      const bz = cz + Math.sin(ang) * rad;
      if (Math.hypot(bx - nx, bz - nz) < 5.5) continue; // avoid Nilambag
      if (!isClearForHouse(bx, bz, placedCityHouses, 1.9)) continue;
      const by = getTerrainHeight(bx, bz);

      dummy.position.set(bx, by - 0.1, bz);
      dummy.rotation.set(0, (rnd() - 0.5) * 0.3, 0);
      dummy.scale.set(1.45 + rnd() * 1.7, 1.4 + rnd() * 3.4, 1.45 + rnd() * 1.7);
      dummy.updateMatrix();
      cityBlocks.setMatrixAt(count, dummy.matrix);
      cityBlocks.setColorAt(count, col.set(palette[(rnd() * palette.length) | 0]));
      placedCityHouses.push([bx, bz]);
      occupiedCoords.push([bx, bz]);
      obstacles.push({ x: bx, z: bz, r: 1.15 });
      count++;
    }
    cityBlocks.count = count;
    root.add(cityBlocks);

    // Mahuva Urban City Core (85 multi-story buildings so Mahuva feels like a big city!)
    const mx = -63.84;
    const mz = 238.84;
    const mahuvaCityBlocks = new THREE.InstancedMesh(bGeo, bMat, 85);
    mahuvaCityBlocks.castShadow = true;
    let mCount = 0;
    const placedMahuvaCity = [[mx, mz], [mx + 1.6, mz - 1.2], [mx - 1.4, mz + 1.2]];
    for (let i = 0; i < 260 && mCount < 85; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 3.2 + Math.sqrt(rnd()) * 11.5;
      const bx = mx + Math.cos(ang) * rad;
      const bz = mz + Math.sin(ang) * rad;
      if (!isClearForHouse(bx, bz, placedMahuvaCity, 1.9)) continue;
      const by = getTerrainHeight(bx, bz);

      dummy.position.set(bx, by - 0.1, bz);
      dummy.rotation.set(0, (rnd() - 0.5) * 0.4, 0);
      dummy.scale.set(1.45 + rnd() * 1.6, 1.8 + rnd() * 3.2, 1.45 + rnd() * 1.6);
      dummy.updateMatrix();
      mahuvaCityBlocks.setMatrixAt(mCount, dummy.matrix);
      mahuvaCityBlocks.setColorAt(mCount, col.set(palette[(rnd() * palette.length) | 0]));
      placedMahuvaCity.push([bx, bz]);
      occupiedCoords.push([bx, bz]);
      obstacles.push({ x: bx, z: bz, r: 1.15 });
      mCount++;
    }
    mahuvaCityBlocks.count = mCount;
    root.add(mahuvaCityBlocks);
  }

  // ==========================================
  // 2. PALITANA · SHATRUNJAYA HILLS TEMPLES (AUTHENTIC TUK & GHAT)
  // ==========================================
  {
    const px = -36.12;
    const pz = 57.12;
    const py = getTerrainHeight(px, pz);
    const palGroup = new THREE.Group();
    palGroup.position.set(px, py - 0.2, pz);

    // Clean marble courtyard floor sitting flush on the summit plateau
    const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.8, 0.55, 20), marbleMat);
    courtyard.position.y = 0.2;
    courtyard.receiveShadow = true;
    palGroup.add(courtyard);

    // Crenellated sandstone Fortified Tuk Wall around summit (with Ram Pol opening at NE ghat)
    const fortR = 7.35;
    const wallSegs = 20;
    const gateAngle = -Math.PI / 4; // faces NE toward Palitana City & Taleti
    for (let i = 0; i < wallSegs; i++) {
      const a = (i / wallSegs) * Math.PI * 2;
      const diff = Math.atan2(Math.sin(a - gateAngle), Math.cos(a - gateAngle));
      if (Math.abs(diff) < 0.22) continue; // Ram Pol entrance opening

      const wx = Math.cos(a) * fortR;
      const wz = Math.sin(a) * fortR;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.35, 0.52), creamStoneMat);
      seg.position.set(wx, 0.85, wz);
      seg.rotation.y = -a + Math.PI / 2;
      seg.castShadow = true;
      palGroup.add(seg);
      obstacles.push({ x: px + wx, z: pz + wz, r: 0.72 });

      // Bastion merlon cap
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.58), sandstoneMat);
      merlon.position.set(wx, 1.65, wz);
      merlon.rotation.y = -a + Math.PI / 2;
      palGroup.add(merlon);
    }

    // Ram Pol Fort Entrance Gatehouse at top of the Ghat
    const gx = Math.cos(gateAngle) * fortR;
    const gz = Math.sin(gateAngle) * fortR;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(gx, 0.45, gz);
    gateGroup.rotation.y = -gateAngle + Math.PI / 2;
    for (const pxOff of [-1.05, 1.05]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.7), sandstoneMat);
      pillar.position.set(pxOff, 1.0, 0);
      gateGroup.add(pillar);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.85), creamStoneMat);
    lintel.position.set(0, 2.1, 0);
    gateGroup.add(lintel);
    const gateDome = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), marbleMat);
    gateDome.position.set(0, 2.38, 0);
    gateGroup.add(gateDome);
    palGroup.add(gateGroup);

    // Grand Central Adinath Temple (Plinth + Mandapa Dome + Tall Shikhara + Saffron Flag)
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 3.8), marbleMat);
    base.position.y = 1.15;
    base.castShadow = true;
    palGroup.add(base);

    const mandapa = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 2.0), creamStoneMat);
    mandapa.position.set(1.6, 0.95, -1.6);
    mandapa.rotation.y = Math.PI / 4;
    palGroup.add(mandapa);
    const mandapaDome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), marbleMat);
    mandapaDome.position.set(1.6, 1.5, -1.6);
    palGroup.add(mandapaDome);
    obstacles.push({ x: px + 1.6, z: pz - 1.6, r: 1.55 });

    addShikhara(palGroup, 0, 1.9, 0, 1.65, 6.2, marbleMat, goldMat);

    const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), goldMat);
    tPole.position.set(0, 8.8, 0);
    palGroup.add(tPole);
    const tFlag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55, 8, 2), saffronMat);
    tFlag.position.set(0.55, 9.2, 0);
    palGroup.add(tFlag);
    wavingFlags.push({ mesh: tFlag, phase: 1.7 });

    // Clustered Ornate Jain Temples inside the Tuk (clear of central walkway)
    const templeSpecs = [
      [-4.2, -2.0, 1.0, 3.4, true],
      [-4.6, 1.6, 0.95, 3.0, false],
      [-2.2, 4.4, 1.05, 3.8, true],
      [1.8, 4.6, 0.9, 2.9, false],
      [4.5, 2.1, 1.0, 3.5, true],
      [4.4, -1.5, 0.85, 2.7, false],
      [1.5, -4.7, 0.95, 3.2, true],
      [-1.8, -4.5, 0.9, 3.1, false],
      [-3.1, -3.4, 0.72, 2.3, true],
      [3.3, 3.4, 0.75, 2.4, false],
    ];
    templeSpecs.forEach(([tx, tz, rad, shH, isCream]) => {
      const mat = isCream ? creamStoneMat : marbleMat;
      const subBase = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.1, 1.1, rad * 2.1), mat);
      subBase.position.set(tx, 0.95, tz);
      subBase.castShadow = true;
      palGroup.add(subBase);
      addShikhara(palGroup, tx, 1.5, tz, rad * 0.88, shH, mat, goldMat);
      obstacles.push({ x: px + tx, z: pz + tz, r: rad * 1.1 });
    });

    // Walkable Stepped Ghat with Side Parapets, Grounded Chhatri Pavilions & Taleti Gate
    const ghatSteps = 24;
    for (let s = 0; s < ghatSteps; s++) {
      const t = s / (ghatSteps - 1);
      const sx = px + 4.8 + t * 9.6;
      const sz = pz - 4.8 - t * 9.6;
      const sy = getTerrainHeight(sx, sz);

      const stepGroup = new THREE.Group();
      stepGroup.position.set(sx, sy + 0.06, sz);
      stepGroup.rotation.y = -Math.PI / 4;

      const tread = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.38, 0.95), creamStoneMat);
      tread.receiveShadow = true;
      stepGroup.add(tread);

      for (const side of [-1.2, 1.2]) {
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.95), sandstoneMat);
        parapet.position.set(side, 0.25, 0);
        stepGroup.add(parapet);
      }

      // 2 Grounded Rest Pavilions (Chhatris) anchored solidly into the hill slope
      if (s === 8 || s === 16) {
        const pav = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), marbleMat);
        pav.position.set(1.6, 0.95, 0);
        stepGroup.add(pav);
        const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 2.2, 8), sandstoneMat);
        pavBase.position.set(1.6, -0.15, 0);
        stepGroup.add(pavBase);
      }

      root.add(stepGroup);
    }

    // Taleti Entrance Arch cleanly at the bottom of the Ghat on flat ground
    const tx0 = px + 14.9;
    const tz0 = pz - 14.9;
    const ty0 = getTerrainHeight(tx0, tz0);
    const taleti = new THREE.Group();
    taleti.position.set(tx0, ty0, tz0);
    taleti.rotation.y = -Math.PI / 4;
    for (const lx of [-1.35, 1.35]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.0, 0.48), sandstoneMat);
      col.position.set(lx, 1.0, 0);
      taleti.add(col);
    }
    const tArch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.6), creamStoneMat);
    tArch.position.set(0, 2.05, 0);
    taleti.add(tArch);
    const tDome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), marbleMat);
    tDome.position.set(0, 2.28, 0);
    taleti.add(tDome);
    root.add(taleti);

    root.add(palGroup);
  }

  // ==========================================
  // 3. NISHKALANK MAHADEV (KOLIYAK SEA TEMPLE)
  // ==========================================
  {
    const nx = 162.54;
    const nz = 25.76;
    const nishGroup = new THREE.Group();
    nishGroup.position.set(nx, 0, nz);

    // Lower stone platform so high tide submerges Shivlings leaving only the tall Dhaja visible!
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.7, 8), creamStoneMat);
    platform.position.y = 0.02;
    platform.castShadow = true;
    nishGroup.add(platform);

    // 5 Swayambhu Shivlings (visible at low tide, submerged at high tide)
    const lingMat = new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 0.45 });
    const offsets = [
      [0, 0],
      [-1.6, -1.2],
      [1.6, -1.2],
      [-1.6, 1.2],
      [1.6, 1.2],
    ];
    offsets.forEach(([ox, oz]) => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.22, 10), marbleMat);
      ped.position.set(ox, 0.38, oz);
      nishGroup.add(ped);
      const ling = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.22, 4, 8), lingMat);
      ling.position.set(ox, 0.52, oz);
      nishGroup.add(ling);
    });

    // Tall Flag Pole & Waving Saffron Dhwaja (always rises proudly above high tide!)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.5, 8), goldMat);
    pole.position.set(0, 3.4, -2.5);
    nishGroup.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1, 10, 2), saffronMat);
    flag.position.set(1.2, 6.0, -2.5);
    nishGroup.add(flag);
    wavingFlags.push({ mesh: flag, phase: 0.0 });

    // Stone causeway toward Koliyak shore
    for (let i = 1; i <= 5; i++) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.6), creamStoneMat);
      pillar.position.set(-i * 2.4, 0.12, 0);
      nishGroup.add(pillar);
    }

    // Darshan Aarti Glow & Floating Flower Petals
    const aartiLight = new THREE.PointLight('#ffb703', 0, 14, 1.6);
    aartiLight.position.set(0, 2.2, 0);
    nishGroup.add(aartiLight);

    const petalColors = ['#f97316', '#facc15', '#ec4899', '#fb7185'];
    const petalGeo = new THREE.BoxGeometry(0.16, 0.04, 0.16);
    const petals = [];
    for (let p = 0; p < 24; p++) {
      const pm = new THREE.Mesh(
        petalGeo,
        new THREE.MeshBasicMaterial({ color: petalColors[p % petalColors.length], transparent: true, opacity: 0.9 })
      );
      pm.visible = false;
      nishGroup.add(pm);
      petals.push({
        mesh: pm,
        ang: (p / 24) * Math.PI * 2,
        rad: 0.6 + (p % 5) * 0.65,
        phase: (p / 24) * 3.5,
        speed: 0.75 + (p % 3) * 0.25,
      });
    }
    // Original Beaded Flower Garlands (Har) & Large 3-Leaf Bilipatra on all 5 Shivlings
    const garlands = [];
    const bilipatras = [];
    const marigoldMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55 });
    const yellowFlowerMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 });
    const roseMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.55 });
    const biliMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.48, side: THREE.DoubleSide });
    const flowerGeo = new THREE.SphereGeometry(0.082, 7, 6);

    // Authentic pointed-oval Bilipatra leaf shape (1 large center + 2 smaller side leaves + stem)
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.11, 0.14, 0, 0.34);
    leafShape.quadraticCurveTo(-0.11, 0.14, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
    leafGeo.rotateX(-Math.PI / 2);
    const stemGeo = new THREE.BoxGeometry(0.026, 0.014, 0.22);

    offsets.forEach(([ox, oz]) => {
      // Beaded marigold & rose garland draped around the Shivling
      const harGroup = new THREE.Group();
      harGroup.position.set(ox, 0.54, oz);
      for (let f = 0; f < 12; f++) {
        const fa = (f / 12) * Math.PI * 2;
        const fMat = f % 4 === 0 ? roseMat : f % 2 === 0 ? yellowFlowerMat : marigoldMat;
        const bead = new THREE.Mesh(flowerGeo, fMat);
        bead.position.set(Math.cos(fa) * 0.27, -Math.abs(Math.cos(fa)) * 0.06, Math.sin(fa) * 0.27);
        harGroup.add(bead);
      }
      harGroup.visible = false;
      nishGroup.add(harGroup);
      garlands.push(harGroup);

      // Authentic 3-leaf Bilipatra resting atop the Shivling
      const biliGroup = new THREE.Group();
      biliGroup.position.set(ox, 0.78, oz);
      biliGroup.rotation.y = Math.PI / 2;

      const centerLeaf = new THREE.Mesh(leafGeo, biliMat);
      centerLeaf.scale.set(1.15, 1, 1.15);
      centerLeaf.position.set(0, 0.01, -0.02);
      biliGroup.add(centerLeaf);

      for (const side of [-1, 1]) {
        const sideLeaf = new THREE.Mesh(leafGeo, biliMat);
        sideLeaf.scale.set(0.82, 1, 0.82);
        sideLeaf.rotation.y = side * 1.12;
        sideLeaf.position.set(side * 0.02, 0.005, 0.04);
        biliGroup.add(sideLeaf);
      }

      const stem = new THREE.Mesh(stemGeo, biliMat);
      stem.position.set(0, 0, 0.14);
      biliGroup.add(stem);

      biliGroup.visible = false;
      nishGroup.add(biliGroup);
      bilipatras.push(biliGroup);
    });

    nishDarshan = { active: false, burstTimer: 0, light: aartiLight, petals, garlands, bilipatras };

    root.add(nishGroup);
  }

  // ==========================================
  // 4. GHOGHA PORT & RO-RO FERRY (SAILING TO HAZIRA)
  // ==========================================
  {
    const gx = 158.76;
    const gz = -12.74;
    const gGroup = new THREE.Group();
    gGroup.position.set(gx, 0, gz);

    // Concrete Jetty extending into the sea
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 4.2), concreteMat);
    jetty.position.set(2, 0.7, 0);
    jetty.castShadow = true;
    gGroup.add(jetty);

    // Terminal Building
    const term = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.2, 5.2), new THREE.MeshStandardMaterial({ color: '#e8edf2' }));
    term.position.set(-4.5, 1.8, 0);
    gGroup.add(term);

    // Lighthouse
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 6.0, 10), new THREE.MeshStandardMaterial({ color: '#d94832' }));
    lh.position.set(8.5, 3.2, -1.6);
    gGroup.add(lh);
    const lhTop = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), goldMat);
    lhTop.position.set(8.5, 6.4, -1.6);
    gGroup.add(lhTop);

    // Rotating Lighthouse Light Beam
    const beamPivot = new THREE.Group();
    beamPivot.position.set(8.5, 6.4, -1.6);
    const beamGeo = new THREE.ConeGeometry(4.5, 28, 12, 1, true);
    beamGeo.translate(0, -14, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe58f',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamPivot.add(beamMesh);
    gGroup.add(beamPivot);
    lighthouseBeam = { pivot: beamPivot, mat: beamMat };

    root.add(gGroup);

    // Hazira Ferry Terminal Jetty across the Gulf (Surat / Hazira side)
    const haziraJetty = new THREE.Group();
    haziraJetty.position.set(305, 0, 128);
    const hPier = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 4.2), concreteMat);
    hPier.position.set(2, 0.7, 0);
    hPier.castShadow = true;
    haziraJetty.add(hPier);
    const hTerm = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.2, 5.2), new THREE.MeshStandardMaterial({ color: '#e8edf2' }));
    hTerm.position.set(9, 1.8, 0);
    haziraJetty.add(hTerm);
    root.add(haziraJetty);

    // Grand Steamer-Style Ro-Ro Ferry Vessel (oriented along +Z for sailing)
    const ferry = new THREE.Group();

    const ferryShape = new THREE.Shape();
    ferryShape.moveTo(-2.5, -7.8);
    ferryShape.lineTo(2.5, -7.8);
    ferryShape.lineTo(2.5, 4.2);
    ferryShape.quadraticCurveTo(2.1, 7.6, 0, 9.4);
    ferryShape.quadraticCurveTo(-2.1, 7.6, -2.5, 4.2);
    ferryShape.closePath();

    const ferryLowerGeo = new THREE.ExtrudeGeometry(ferryShape, { depth: 0.9, bevelEnabled: false });
    ferryLowerGeo.rotateX(-Math.PI / 2);
    const ferryUpperGeo = new THREE.ExtrudeGeometry(ferryShape, { depth: 1.3, bevelEnabled: false });
    ferryUpperGeo.rotateX(-Math.PI / 2);

    const ferryLower = new THREE.Mesh(
      ferryLowerGeo,
      new THREE.MeshStandardMaterial({ color: '#9e2a2b', roughness: 0.75 })
    );
    ferryLower.position.y = -0.1;
    ferryLower.castShadow = true;
    ferry.add(ferryLower);

    const ferryUpper = new THREE.Mesh(
      ferryUpperGeo,
      new THREE.MeshStandardMaterial({ color: '#1b355c', roughness: 0.65 })
    );
    ferryUpper.position.y = 0.8;
    ferryUpper.castShadow = true;
    ferry.add(ferryUpper);

    // Orange waterline accent & main vehicle deck floor
    const carDeck = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.2, 11.4),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
    );
    carDeck.position.set(0, 2.1, -1.2);
    ferry.add(carDeck);

    // Parked vehicles (cars & trucks) riding on the open Ro-Ro deck!
    const vehColors = ['#facc15', '#ef4444', '#38bdf8', '#f8fafc', '#22c55e', '#f97316'];
    for (let v = 0; v < 6; v++) {
      const vx = v % 2 === 0 ? -1.1 : 1.1;
      const vz = 2.6 - Math.floor(v / 2) * 2.3;
      const veh = new THREE.Group();
      veh.position.set(vx, 2.2, vz);
      const vBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.45, 1.75),
        new THREE.MeshStandardMaterial({ color: vehColors[v], roughness: 0.4 })
      );
      vBody.position.y = 0.25;
      veh.add(vBody);
      const vTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.32, 0.95),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25 })
      );
      vTop.position.set(0, 0.6, -0.1);
      veh.add(vTop);
      ferry.add(veh);
    }

    // Multi-tier Passenger Superstructure (Titanic / Grand Steamer style)
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 7.6), marbleMat);
    upperDeck.position.set(0, 3.55, -2.6);
    upperDeck.castShadow = true;
    ferry.add(upperDeck);

    // Cabin window row along superstructure
    const cabinWin = new THREE.Mesh(
      new THREE.BoxGeometry(4.28, 0.36, 6.8),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 })
    );
    cabinWin.position.set(0, 3.7, -2.6);
    ferry.add(cabinWin);

    // Captain's Bridge & Mast
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.05, 2.4), marbleMat);
    bridge.position.set(0, 4.75, 0.2);
    bridge.castShadow = true;
    ferry.add(bridge);

    const bridgeWin = new THREE.Mesh(
      new THREE.BoxGeometry(4.56, 0.38, 1.8),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 })
    );
    bridgeWin.position.set(0, 4.85, 0.35);
    ferry.add(bridgeWin);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 2.4, 6),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1' })
    );
    mast.position.set(0, 6.2, 0.2);
    ferry.add(mast);

    // Twin Classic Steamer Chimneys / Funnels (gold-ochre + black top bands)
    const funnelGoldMat = new THREE.MeshStandardMaterial({ color: '#d99126', roughness: 0.5 });
    const funnelCapMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
    const smokeGeo = new THREE.SphereGeometry(0.42, 8, 6);
    const smokePuffs = [];

    for (const fz of [-1.8, -4.4]) {
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 1.9, 12), funnelGoldMat);
      fBase.position.set(0, 5.1, fz);
      fBase.rotation.x = -0.1;
      fBase.castShadow = true;
      ferry.add(fBase);

      const fCap = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.47, 0.45, 12), funnelCapMat);
      fCap.position.set(0, 6.18, fz - 0.11);
      fCap.rotation.x = -0.1;
      ferry.add(fCap);

      for (let s = 0; s < 8; s++) {
        const smMat = new THREE.MeshBasicMaterial({
          color: '#e2e8f0',
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(smokeGeo, smMat);
        puff.position.set(0, 6.45, fz - 0.15);
        ferry.add(puff);
        smokePuffs.push({ mesh: puff, mat: smMat, offset: s / 8, baseZ: fz - 0.15 });
      }
    }

    // Wide V-shaped sea wake behind stern (-Z)
    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 9.5),
      new THREE.MeshBasicMaterial({ color: '#e0f7ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.16, -12.4);
    ferry.add(wake);

    ferry.position.set(172, 0.25, -6);
    root.add(ferry);
    roroFerry = { mesh: ferry, wake, smokePuffs };
  }

  // ==========================================
  // 5. ALANG SHIP BREAKING YARD (REALISTIC SHIPS)
  // ==========================================
  {
    const ax = 121.24;
    const az = 103.6;
    const aGroup = new THREE.Group();
    aGroup.position.set(ax, 0, az);

    const craneRed = new THREE.MeshStandardMaterial({ color: '#d64527', roughness: 0.6 });
    const craneBlue = new THREE.MeshStandardMaterial({ color: '#2b5ca8', roughness: 0.6 });
    const rustHullMat = new THREE.MeshStandardMaterial({ color: '#9e3326', roughness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.4 });
    const shipColors = ['#1f365c', '#2f3d47', '#3b2824'];
    const contColors = ['#e04a2a', '#2f64c0', '#eab308', '#16a34a'];

    // Pointed ocean-ship hull profile (extruded vertically)
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-5.2, -1.55);
    hullShape.lineTo(3.2, -1.55);
    hullShape.quadraticCurveTo(5.6, -1.0, 6.4, 0);
    hullShape.quadraticCurveTo(5.6, 1.0, 3.2, 1.55);
    hullShape.lineTo(-5.2, 1.55);
    hullShape.closePath();

    const lowerHullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.9, bevelEnabled: false });
    lowerHullGeo.rotateX(-Math.PI / 2);
    const upperHullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 1.2, bevelEnabled: false });
    upperHullGeo.rotateX(-Math.PI / 2);

    const alangCranes = [];

    // 3 Realistic Beached Ocean Vessels along the Alang coast
    for (let i = 0; i < 3; i++) {
      const ship = new THREE.Group();
      const sz = -10 + i * 10;
      ship.position.set(3.2 + i * 0.6, 0.05, sz);
      ship.rotation.y = -0.28;

      // Red lower waterline hull
      const lower = new THREE.Mesh(lowerHullGeo, rustHullMat);
      lower.position.y = 0.0;
      lower.castShadow = true;
      ship.add(lower);

      // Dark upper hull + deck rim
      const upper = new THREE.Mesh(upperHullGeo, new THREE.MeshStandardMaterial({ color: shipColors[i], roughness: 0.7 }));
      upper.position.y = 0.9;
      upper.castShadow = true;
      ship.add(upper);

      // Multi-deck white bridge superstructure at stern (middle ship i === 1 has stern superstructure already cut down!)
      if (i !== 1) {
        const deck1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 2.5), marbleMat);
        deck1.position.set(-3.4, 2.7, 0);
        deck1.castShadow = true;
        ship.add(deck1);

        const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.0, 2.1), marbleMat);
        deck2.position.set(-3.5, 3.85, 0);
        ship.add(deck2);

        // Dark bridge windows
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.35, 1.8), glassMat);
        win.position.set(-3.45, 4.0, 0);
        ship.add(win);

        // Smokestack / funnel
        const funnel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.42, 1.2, 10),
          new THREE.MeshStandardMaterial({ color: '#e04a2a', roughness: 0.6 })
        );
        funnel.position.set(-4.3, 3.9, 0);
        ship.add(funnel);
      }

      // Cargo containers / deck hatches on foredeck (middle ship i === 1 is actively being dismantled)
      const contLimit = i === 1 ? 1 : 3;
      for (let c = 0; c < contLimit; c++) {
        const cont = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.75, 1.9),
          new THREE.MeshStandardMaterial({ color: contColors[(i + c) % contColors.length], roughness: 0.75 })
        );
        cont.position.set(-0.6 + c * 1.9, 2.45, 0);
        cont.castShadow = true;
        ship.add(cont);
      }

      // Active dismantling visuals on middle vessel (i === 1): cut hull ribs + tilted broken bow & stern cut visible from quay
      if (i === 1) {
        const scrapSteelMat = new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.85, metalness: 0.35 });
        const cutGlowMat = new THREE.MeshBasicMaterial({ color: '#fb923c' });
        for (let r = 0; r < 6; r++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 2.55), scrapSteelMat);
          rib.position.set(-3.4 + r * 1.15, 2.05, 0);
          rib.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.09;
          ship.add(rib);
        }
        // Cut/tilted bow plate falling forward into shallow water
        const brokenBow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 2.2), rustHullMat);
        brokenBow.position.set(5.3, 0.55, 0.25);
        brokenBow.rotation.set(0.18, 0.14, -0.42);
        brokenBow.castShadow = true;
        ship.add(brokenBow);

        // Glowing oxy-acetylene cutting seams (visible from both quay and sea!)
        const cutSeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 2.35), cutGlowMat);
        cutSeam.position.set(-2.1, 1.85, 0);
        ship.add(cutSeam);
        const cutSeam2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 2.25), cutGlowMat);
        cutSeam2.position.set(4.15, 1.45, 0);
        ship.add(cutSeam2);
      }

      aGroup.add(ship);

      // Solid ship hull colliders so player/vehicles cannot walk inside any vessel
      const shipWorldX = ax + 3.2 + i * 0.6;
      const shipWorldZ = az + sz;
      for (const offset of [-3.4, 0.2, 3.8]) {
        obstacles.push({
          x: shipWorldX + Math.cos(-0.28) * offset,
          z: shipWorldZ - Math.sin(-0.28) * offset,
          r: 1.85,
        });
      }

      // Shipyard Crane sitting cleanly on the concrete port quay beside each ship
      const crane = new THREE.Group();
      crane.position.set(-3.2, 1.1, sz);
      obstacles.push({ x: ax - 3.2, z: az + sz, r: 0.78 });
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.8, 0.65), i === 1 ? craneBlue : craneRed);
      mast.position.y = 2.9;
      mast.castShadow = true;
      crane.add(mast);

      const boomPivot = new THREE.Group();
      boomPivot.position.set(0, 5.6, 0);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 0.45), i === 1 ? craneBlue : craneRed);
      boom.position.set(2.4, 0.2, 0);
      boomPivot.add(boom);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.0), marbleMat);
      cab.position.set(-0.6, -0.2, 0);
      boomPivot.add(cab);

      // Hanging steel cable + lifted hull plate / salvage crate on EVERY shipyard crane!
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6),
        new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.3 })
      );
      cable.position.set(5.4, -1.4, 0);
      boomPivot.add(cable);

      const liftedPlate = new THREE.Mesh(
        i === 1 ? new THREE.BoxGeometry(1.75, 0.22, 1.35) : new THREE.BoxGeometry(1.35, 0.65, 1.15),
        i === 1 ? rustHullMat : new THREE.MeshStandardMaterial({ color: contColors[i], roughness: 0.7 })
      );
      liftedPlate.position.set(5.4, -2.85, 0);
      liftedPlate.castShadow = true;
      boomPivot.add(liftedPlate);

      alangCranes.push({
        boomPivot,
        cable,
        liftedPlate,
        speed: 0.38 + i * 0.11,
        phase: i * 1.9,
      });

      if (i === 1) {

        // Gas-cutting sparks & torch glow on the quay-facing cut seam + upper ship deck welder
        const torchGlow = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 10, 10),
          new THREE.MeshBasicMaterial({
            color: '#fef08a',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        torchGlow.position.set(1.75, 2.2, 0.25);
        aGroup.add(torchGlow);

        const sparkLight = new THREE.PointLight('#ff9e2c', 3.2, 14);
        sparkLight.position.set(1.9, 2.5, 0.25);
        aGroup.add(sparkLight);

        const sparks = [];
        for (let sp = 0; sp < 26; sp++) {
          const spMat = new THREE.MeshBasicMaterial({
            color: sp % 3 === 0 ? '#ffffff' : sp % 2 === 0 ? '#fb923c' : '#facc15',
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const spMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), spMat);
          aGroup.add(spMesh);
          const ang = (sp / 26) * Math.PI * 2 + (sp % 3) * 0.35;
          const spd = 1.4 + (sp % 5) * 0.55;
          sparks.push({
            mesh: spMesh,
            mat: spMat,
            phase: sp / 26,
            vx: Math.cos(ang) * spd,
            vz: Math.sin(ang) * spd,
            vy: 2.1 + (sp % 4) * 0.55,
          });
        }

        const deckTorchGlow = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 10, 10),
          new THREE.MeshBasicMaterial({
            color: '#fde047',
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        deckTorchGlow.position.set(2.55, 2.35, -0.95);
        aGroup.add(deckTorchGlow);

        const deckSparks = [];
        for (let sp = 0; sp < 18; sp++) {
          const spMat = new THREE.MeshBasicMaterial({
            color: sp % 2 === 0 ? '#f97316' : '#fef08a',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const spMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.15), spMat);
          aGroup.add(spMesh);
          const ang = (sp / 18) * Math.PI * 2;
          const spd = 1.2 + (sp % 4) * 0.5;
          deckSparks.push({
            mesh: spMesh,
            mat: spMat,
            phase: sp / 18,
            vx: Math.cos(ang) * spd,
            vz: Math.sin(ang) * spd,
            vy: 1.9 + (sp % 3) * 0.55,
          });
        }

        // Helper for realistic, complete human shipyard workers (not cartoon boxes!)
        const quayBaseY = Math.max(0.2, getTerrainHeight(ax - 4, az)) + 0.5;
        const bootMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
        const hairMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.85 });
        const gloveMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.85 });
        const torsoGeo = new THREE.LatheGeometry([
          new THREE.Vector2(0, 0.34),
          new THREE.Vector2(0.06, 0.34),
          new THREE.Vector2(0.21, 0.25),
          new THREE.Vector2(0.2, 0.08),
          new THREE.Vector2(0.155, -0.14),
          new THREE.Vector2(0.17, -0.34),
          new THREE.Vector2(0, -0.34),
        ], 12);
        const legGeo = new THREE.CylinderGeometry(0.082, 0.064, 0.78, 10);
        legGeo.translate(0, -0.39, 0);
        const armGeo = new THREE.CylinderGeometry(0.056, 0.044, 0.56, 8);
        armGeo.translate(0, -0.28, 0);

        const makeWorker = ({
          shirt = '#0284c7',
          vest = '#facc15',
          pant = '#1e293b',
          skin = '#9a5b3c',
          helmet = '#facc15',
        } = {}) => {
          const wg = new THREE.Group();
          wg.scale.setScalar(0.58);
          const shirtM = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.75 });
          const vestM = new THREE.MeshStandardMaterial({ color: vest, roughness: 0.5 });
          const pantM = new THREE.MeshStandardMaterial({ color: pant, roughness: 0.85 });
          const skinM = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.75 });
          const helmM = new THREE.MeshStandardMaterial({ color: helmet, roughness: 0.35 });

          const leftLegPivot = new THREE.Group();
          leftLegPivot.position.set(-0.095, 0.82, 0);
          const lLeg = new THREE.Mesh(legGeo, pantM);
          lLeg.castShadow = true;
          leftLegPivot.add(lLeg);
          const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.2), bootMat);
          lBoot.position.set(0, -0.78, 0.03);
          leftLegPivot.add(lBoot);
          wg.add(leftLegPivot);

          const rightLegPivot = new THREE.Group();
          rightLegPivot.position.set(0.095, 0.82, 0);
          const rLeg = new THREE.Mesh(legGeo, pantM);
          rLeg.castShadow = true;
          rightLegPivot.add(rLeg);
          const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.2), bootMat);
          rBoot.position.set(0, -0.78, 0.03);
          rightLegPivot.add(rBoot);
          wg.add(rightLegPivot);

          const torso = new THREE.Mesh(torsoGeo, shirtM);
          torso.position.y = 1.15;
          torso.castShadow = true;
          wg.add(torso);

          // High-visibility safety vest band
          const vestBand = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.165, 0.32, 12), vestM);
          vestBand.position.y = 1.14;
          wg.add(vestBand);

          const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.14, 8), skinM);
          neck.position.y = 1.51;
          wg.add(neck);

          const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinM);
          head.position.y = 1.67;
          head.castShadow = true;
          wg.add(head);

          const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.148, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
            hairMat
          );
          hair.position.y = 1.68;
          hair.rotation.x = -0.2;
          wg.add(hair);

          // Safety helmet + front visor brim
          const helm = new THREE.Mesh(
            new THREE.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
            helmM
          );
          helm.position.y = 1.72;
          wg.add(helm);
          const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.12), helmM);
          brim.position.set(0, 1.72, 0.13);
          wg.add(brim);

          const leftArmPivot = new THREE.Group();
          leftArmPivot.position.set(-0.24, 1.4, 0);
          const lArm = new THREE.Mesh(armGeo, shirtM);
          leftArmPivot.add(lArm);
          const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), gloveMat);
          lHand.position.y = -0.57;
          leftArmPivot.add(lHand);
          wg.add(leftArmPivot);

          const rightArmPivot = new THREE.Group();
          rightArmPivot.position.set(0.24, 1.4, 0);
          const rArm = new THREE.Mesh(armGeo, shirtM);
          rightArmPivot.add(rArm);
          const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), gloveMat);
          rHand.position.y = -0.57;
          rightArmPivot.add(rHand);
          wg.add(rightArmPivot);

          return { wg, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot };
        };

        // Worker 1: Gas Cutter with oxy-acetylene torch
        const w1 = makeWorker({ shirt: '#1d4ed8', vest: '#f97316', skin: '#9a5b3c', helmet: '#facc15' });
        w1.wg.position.set(0.35, quayBaseY, 0.4);
        w1.wg.rotation.y = Math.PI / 2;
        w1.rightArmPivot.rotation.x = -1.25;
        w1.leftArmPivot.rotation.x = -0.85;
        const torchPipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.026, 0.026, 0.85, 6),
          new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7 })
        );
        torchPipe.position.set(0, -0.58, 0.4);
        torchPipe.rotation.x = Math.PI / 2;
        w1.rightArmPivot.add(torchPipe);
        aGroup.add(w1.wg);

        // Worker 2: Heavy Sledgehammer Breaker smashing steel plates
        const w2 = makeWorker({ shirt: '#334155', vest: '#eab308', skin: '#c68642', helmet: '#facc15' });
        w2.wg.position.set(-1.35, quayBaseY, 2.5);
        w2.wg.rotation.y = -0.55;
        const hHandle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 1.05, 6),
          new THREE.MeshStandardMaterial({ color: '#78350f' })
        );
        hHandle.rotation.x = Math.PI / 2;
        hHandle.position.set(-0.22, -0.55, 0.48);
        w2.rightArmPivot.add(hHandle);
        const hHeadMetal = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.16, 0.18),
          new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.8 })
        );
        hHeadMetal.position.set(-0.22, -0.55, 0.98);
        w2.rightArmPivot.add(hHeadMetal);
        aGroup.add(w2.wg);

        // Worker 3: Deck Welder / Torch Cutter up on the ship's cut section
        const w3 = makeWorker({ shirt: '#0f766e', vest: '#f97316', skin: '#8d5524', helmet: '#ffffff' });
        w3.wg.position.set(2.05, 1.95, -1.25);
        w3.wg.rotation.y = -0.4;
        w3.rightArmPivot.rotation.x = -1.1;
        w3.leftArmPivot.rotation.x = -0.7;
        aGroup.add(w3.wg);

        // Worker 4: Crane Signalman on the quay guiding the crane boom
        const w4 = makeWorker({ shirt: '#1e293b', vest: '#fb923c', skin: '#b87a4b', helmet: '#ef4444' });
        w4.wg.position.set(-4.35, quayBaseY, -1.6);
        w4.wg.rotation.y = 1.25;
        aGroup.add(w4.wg);

        // Worker 5: Steel Scrap Carrier walking along the quay
        const w5 = makeWorker({ shirt: '#475569', vest: '#facc15', skin: '#c68642', helmet: '#facc15' });
        w5.wg.position.set(-3.2, quayBaseY, 4.2);
        w5.rightArmPivot.rotation.x = -0.9;
        w5.leftArmPivot.rotation.x = -0.9;
        const carriedBeam = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.1, 0.12),
          rustHullMat
        );
        carriedBeam.position.set(-0.24, -0.56, 0.28);
        w5.rightArmPivot.add(carriedBeam);
        aGroup.add(w5.wg);

        // Worker 6: Yard Supervisor inspecting near containers
        const w6 = makeWorker({ shirt: '#e2e8f0', vest: '#eab308', skin: '#d2996c', helmet: '#ffffff' });
        w6.wg.position.set(-5.6, quayBaseY, -4.6);
        w6.wg.rotation.y = 0.7;
        w6.leftArmPivot.rotation.x = -0.65;
        const clipboard = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.04, 0.32),
          new THREE.MeshStandardMaterial({ color: '#78350f' })
        );
        clipboard.position.set(0, -0.56, 0.14);
        w6.leftArmPivot.add(clipboard);
        aGroup.add(w6.wg);

        // Breaking steel hull chunk that cracks off & smashes into smaller scrap pieces ("bhuko")
        const fallingChunk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.9), rustHullMat);
        fallingChunk.castShadow = true;
        aGroup.add(fallingChunk);

        const scrapPieces = [];
        for (let p = 0; p < 8; p++) {
          const piece = new THREE.Mesh(
            new THREE.BoxGeometry(0.24 + (p % 3) * 0.08, 0.12, 0.2 + (p % 2) * 0.08),
            rustHullMat
          );
          aGroup.add(piece);
          const ang = (p / 8) * Math.PI * 2;
          scrapPieces.push({
            mesh: piece,
            vx: Math.cos(ang) * (1.1 + (p % 3) * 0.45),
            vz: Math.sin(ang) * (1.1 + (p % 2) * 0.45),
          });
        }

        alangYard = {
          boomPivot,
          cable,
          liftedPlate,
          torchGlow,
          sparkLight,
          sparks,
          deckTorchGlow,
          deckSparks,
          cArmPivot: w1.rightArmPivot,
          hammerArmPivot: w2.rightArmPivot,
          hammerLeftArmPivot: w2.leftArmPivot,
          deckCutterArm: w3.rightArmPivot,
          signalArm: w4.rightArmPivot,
          carrier: w5,
          fallingChunk,
          scrapPieces,
          quayBaseY,
          lastStage: -1,
        };
      }

      crane.add(boomPivot);
      aGroup.add(crane);
    }

    // Ship-to-Ship Transfer Crane between Ship 1 (z=0) and Ship 2 (z=10) moving cargo from Ship 1 -> Ship 2
    const tCrane = new THREE.Group();
    tCrane.position.set(-2.2, 1.1, 5.0);
    obstacles.push({ x: ax - 2.2, z: az + 5.0, r: 0.78 });
    const tMast = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.4, 0.7), new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 }));
    tMast.position.y = 3.2;
    tMast.castShadow = true;
    tCrane.add(tMast);

    const transferPivot = new THREE.Group();
    transferPivot.position.set(0, 6.2, 0);
    const tBoom = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 0.45), new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 }));
    tBoom.position.set(3.4, 0.2, 0);
    transferPivot.add(tBoom);
    const tCab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.05), marbleMat);
    tCab.position.set(-0.6, -0.2, 0);
    transferPivot.add(tCab);

    const tCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.3 })
    );
    tCable.position.set(7.8, -1.8, 0);
    transferPivot.add(tCable);

    const transferCargo = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.8, 1.45),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65 })
    );
    transferCargo.position.set(7.8, -3.6, 0);
    transferCargo.castShadow = true;
    transferPivot.add(transferCargo);

    tCrane.add(transferPivot);
    aGroup.add(tCrane);

    // Receiving cargo crate on Ship 2's deck (appears when dropped by the transfer crane)
    const ship2PlacedCrate = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.8, 1.45),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65 })
    );
    ship2PlacedCrate.position.set(4.1, 2.75, 9.6);
    ship2PlacedCrate.rotation.y = -0.28;
    ship2PlacedCrate.castShadow = true;
    aGroup.add(ship2PlacedCrate);

    if (alangYard) {
      alangYard.alangCranes = alangCranes;
      alangYard.transferPivot = transferPivot;
      alangYard.tCable = tCable;
      alangYard.transferCargo = transferCargo;
      alangYard.ship2PlacedCrate = ship2PlacedCrate;

      // 3 Small Port Tug / Fishing Boats ("nani hodiyo") bobbing near Alang ships for a real port feel
      const smallBoats = [];
      const boatConfigs = [
        { x: 6.2, z: -15.6, rot: 0.45, hull: '#0284c7', trim: '#f8fafc', phase: 0.0 },
        { x: 9.8, z: 4.8, rot: -0.35, hull: '#b45309', trim: '#fef08a', phase: 1.7 },
        { x: 7.4, z: 16.0, rot: 0.25, hull: '#0f766e', trim: '#e2e8f0', phase: 3.1 },
      ];
      const boatShape = new THREE.Shape();
      boatShape.moveTo(-1.1, -0.42);
      boatShape.lineTo(0.65, -0.42);
      boatShape.quadraticCurveTo(1.25, -0.24, 1.45, 0);
      boatShape.quadraticCurveTo(1.25, 0.24, 0.65, 0.42);
      boatShape.lineTo(-1.1, 0.42);
      boatShape.closePath();
      const boatHullGeo = new THREE.ExtrudeGeometry(boatShape, { depth: 0.38, bevelEnabled: false });
      boatHullGeo.rotateX(-Math.PI / 2);

      for (const bc of boatConfigs) {
        const boat = new THREE.Group();
        boat.position.set(bc.x, 0.12, bc.z);
        boat.rotation.y = bc.rot;

        const bHull = new THREE.Mesh(boatHullGeo, new THREE.MeshStandardMaterial({ color: bc.hull, roughness: 0.7 }));
        bHull.castShadow = true;
        boat.add(bHull);

        const bCabin = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.48, 0.54),
          new THREE.MeshStandardMaterial({ color: bc.trim, roughness: 0.6 })
        );
        bCabin.position.set(-0.28, 0.56, 0);
        bCabin.castShadow = true;
        boat.add(bCabin);

        const bMast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.035, 0.95, 6),
          new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 })
        );
        bMast.position.set(0.35, 0.72, 0);
        boat.add(bMast);

        aGroup.add(boat);
        smallBoats.push({ mesh: boat, baseRot: bc.rot, phase: bc.phase });
      }
      alangYard.smallBoats = smallBoats;
    }

    // Concrete Coastal Port Quay / Wharf & Shipyard Containers behind the ships
    const quayY = Math.max(0.2, getTerrainHeight(ax - 4, az));
    const quay = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.2, 32), concreteMat);
    quay.position.set(-5.5, quayY - 0.1, 0);
    quay.castShadow = true;
    aGroup.add(quay);

    // Port Warehouse / Office Shed
    const shed = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 2.0, 7.5),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 })
    );
    shed.position.set(-8.2, quayY + 1.4, -8);
    shed.castShadow = true;
    aGroup.add(shed);
    obstacles.push({ x: ax - 8.2, z: az - 10.0, r: 2.2 }, { x: ax - 8.2, z: az - 6.0, r: 2.2 });

    // Scrap steel plates pile on the quay beside the active crane
    for (let sp = 0; sp < 4; sp++) {
      const scrap = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.2, 1.3),
        rustHullMat
      );
      scrap.position.set(-2.4 + (sp % 2) * 0.3, quayY + 0.6 + sp * 0.22, 3.2);
      scrap.rotation.y = sp * 0.35;
      scrap.castShadow = true;
      aGroup.add(scrap);
    }
    obstacles.push({ x: ax - 2.4, z: az + 3.2, r: 1.35 });

    // Realistic Katmal (Scrap Metal, Cut Pipes, Beams & Rusted Drums) Piles across the Alang yard
    const rustDarkMat = new THREE.MeshStandardMaterial({ color: '#5c2416', roughness: 0.9, metalness: 0.35 });
    const steelScrapMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.78, metalness: 0.45 });
    const copperRustMat = new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.88, metalness: 0.25 });
    const addScrapHeap = (hx, hz, s = 1) => {
      const hg = new THREE.Group();
      hg.position.set(hx, quayY + 0.5, hz);
      hg.scale.setScalar(s);

      // Irregular crushed metal core mound
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rustDarkMat);
      core.scale.set(1.35, 0.58, 1.15);
      core.position.y = 0.22;
      core.castShadow = true;
      hg.add(core);

      // Jagged rusted hull plates & girders sticking out at varied angles
      for (let p = 0; p < 7; p++) {
        const ang = (p / 7) * Math.PI * 2 + 0.4;
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(1.15 + (p % 3) * 0.3, 0.14, 0.65 + (p % 2) * 0.25),
          p % 3 === 0 ? steelScrapMat : p % 2 === 0 ? copperRustMat : rustHullMat
        );
        plate.position.set(Math.cos(ang) * 0.55, 0.28 + (p % 3) * 0.18, Math.sin(ang) * 0.5);
        plate.rotation.set((p % 3 - 1) * 0.45, ang, (p % 2 === 0 ? 1 : -1) * 0.35);
        plate.castShadow = true;
        hg.add(plate);
      }

      // Cut ship pipes & steel beams
      for (let b = 0; b < 4; b++) {
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 1.55, 8),
          b % 2 === 0 ? steelScrapMat : copperRustMat
        );
        pipe.position.set(-0.3 + b * 0.28, 0.48 + (b % 2) * 0.2, 0.25 - b * 0.15);
        pipe.rotation.set(0.4 + b * 0.3, b * 0.7, Math.PI / 2 - 0.35);
        pipe.castShadow = true;
        hg.add(pipe);
      }

      // Tipped rusted metal drum beside the heap
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.58, 10), bMat(rustDarkMat, copperRustMat, hx));
      drum.position.set(0.95, 0.24, -0.55);
      drum.rotation.z = Math.PI / 2 - 0.12;
      drum.rotation.y = 0.6;
      drum.castShadow = true;
      hg.add(drum);

      aGroup.add(hg);
      obstacles.push({ x: ax + hx, z: az + hz, r: 1.45 * s });
    };
    function bMat(m1, m2, seedVal) {
      return Math.abs(Math.round(seedVal)) % 2 === 0 ? m1 : m2;
    }

    addScrapHeap(-2.4, -7.2, 1.05);  // Near North ship & crane
    addScrapHeap(-5.2, 1.2, 0.95);   // Mid-yard scrap mound
    addScrapHeap(-2.1, 8.8, 1.12);   // South ship scrap heap
    addScrapHeap(-4.6, -12.8, 0.9);  // North quay corner katmal

    // Oxy-acetylene cutting gas cylinders near the gas-cutter worker
    for (const [cx, cz, col] of [
      [-0.35, 1.15, '#dc2626'],
      [-0.58, 1.32, '#1d4ed8'],
      [-4.9, -2.3, '#dc2626'],
      [-5.12, -2.15, '#0f172a'],
    ]) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.82, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.4 })
      );
      tank.position.set(cx, quayY + 0.91, cz);
      tank.castShadow = true;
      aGroup.add(tank);
    }

    // Stacked Shipping Containers on the port yard
    for (let k = 0; k < 6; k++) {
      const bx = -7.6 + (k % 2) * 1.9;
      const bz = 4 + (k % 3) * 3.4;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.9, 2.8),
        new THREE.MeshStandardMaterial({ color: contColors[k % contColors.length], roughness: 0.75 })
      );
      box.position.set(bx, quayY + 0.95 + Math.floor(k / 4) * 0.9, bz);
      box.castShadow = true;
      aGroup.add(box);
      if (k < 4) obstacles.push({ x: ax + bx, z: az + bz, r: 1.55 });
    }

    root.add(aGroup);
  }

  // ==========================================
  // 6. VELAVADAR BLACKBUCK NATIONAL PARK (EXPANDED HERD)
  // ==========================================
  {
    const vx = 46.76;
    const vz = -162.82;
    const vy = getTerrainHeight(vx, vz);
    const vGroup = new THREE.Group();
    vGroup.position.set(vx, vy, vz);

    // Wooden Watchtower
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7a5436', roughness: 0.9 });
    for (const [lx, lz] of [
      [-1.1, -1.1],
      [1.1, -1.1],
      [-1.1, 1.1],
      [1.1, 1.1],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.8, 6), woodMat);
      leg.position.set(lx, 2.4, lz);
      vGroup.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 3.0), woodMat);
    deck.position.y = 4.7;
    vGroup.add(deck);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.4, 4), new THREE.MeshStandardMaterial({ color: '#b89456' }));
    roof.position.y = 6.3;
    roof.rotation.y = Math.PI / 4;
    vGroup.add(roof);

    // Rich Herd of 28 Realistic Indian Blackbucks (with spiral horns & white markings) & Nilgai
    const buckDark = new THREE.MeshStandardMaterial({ color: '#1b1613', roughness: 0.65 });
    const buckTan = new THREE.MeshStandardMaterial({ color: '#c88d4f', roughness: 0.75 });
    const nilgaiMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.8 });
    const hornMat = new THREE.MeshStandardMaterial({ color: '#2b241f', roughness: 0.55 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 });
    const whiteBellyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });

    // Shared sculpted geometries for realistic Blackbuck silhouette
    const torsoGeo = new THREE.CapsuleGeometry(0.21, 0.56, 6, 10);
    torsoGeo.rotateX(Math.PI / 2);
    const chestGeo = new THREE.SphereGeometry(0.22, 8, 8);
    const bellyGeo = new THREE.CapsuleGeometry(0.16, 0.46, 5, 8);
    bellyGeo.rotateX(Math.PI / 2);
    const neckGeo = new THREE.CylinderGeometry(0.085, 0.135, 0.54, 8);
    const throatGeo = new THREE.CylinderGeometry(0.065, 0.105, 0.46, 6);
    const craniumGeo = new THREE.SphereGeometry(0.115, 8, 8);
    const snoutGeo = new THREE.CylinderGeometry(0.052, 0.085, 0.22, 8);
    snoutGeo.rotateX(Math.PI / 2);
    const eyeRingGeo = new THREE.SphereGeometry(0.044, 6, 6);
    const eyePupilGeo = new THREE.SphereGeometry(0.025, 6, 6);
    const earGeo = new THREE.ConeGeometry(0.042, 0.2, 5);
    const upperLegGeo = new THREE.CylinderGeometry(0.055, 0.038, 0.28, 6);
    const lowerLegGeo = new THREE.CylinderGeometry(0.032, 0.026, 0.3, 6);
    const tailGeo = new THREE.ConeGeometry(0.035, 0.18, 5);

    // Signature ringed spiral corkscrew horn geometry (left & right V-sweep)
    const buildSpiralHornGeo = (side) => {
      const pts = [];
      const steps = 26;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const angle = t * Math.PI * 5.2; // 2.6 corkscrew turns
        const r = 0.034 * (1 - t * 0.45);
        const x = side * (0.04 + t * 0.18) + Math.cos(angle) * r;
        const y = t * 0.58;
        const z = -t * 0.24 + Math.sin(angle) * r;
        pts.push(new THREE.Vector3(x, y, z));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022, 6, false);
    };
    const leftHornGeo = buildSpiralHornGeo(-1);
    const rightHornGeo = buildSpiralHornGeo(1);

    let seed = 314;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    for (let i = 0; i < 28; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 2.8 + Math.sqrt(rnd()) * 11.5;
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad;
      const isNilgai = i >= 23;
      const isMaleBuck = !isNilgai && i % 2 === 0;
      const mat = isNilgai ? nilgaiMat : isMaleBuck ? buckDark : buckTan;
      const sc = isNilgai ? 1.38 : 0.96 + rnd() * 0.22;

      const animal = new THREE.Group();
      animal.position.set(bx, 0, bz);
      animal.rotation.y = rnd() * Math.PI * 2;
      animal.scale.setScalar(sc);

      // Sculpted torso, chest & white underbelly
      const body = new THREE.Mesh(torsoGeo, mat);
      body.position.set(0, 0.68, 0);
      body.castShadow = true;
      animal.add(body);

      const chest = new THREE.Mesh(chestGeo, mat);
      chest.position.set(0, 0.7, 0.24);
      animal.add(chest);

      const belly = new THREE.Mesh(bellyGeo, whiteBellyMat);
      belly.position.set(0, 0.56, -0.02);
      animal.add(belly);

      // White rump patch & short tail
      const rump = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), whiteBellyMat);
      rump.position.set(0, 0.65, -0.36);
      animal.add(rump);

      const tail = new THREE.Mesh(tailGeo, mat);
      tail.position.set(0, 0.68, -0.48);
      tail.rotation.x = -0.65;
      animal.add(tail);

      // 4 slender jointed legs with dark hooves
      for (const [lx, lz, isFront] of [
        [-0.12, 0.28, true],
        [0.12, 0.28, true],
        [-0.13, -0.28, false],
        [0.13, -0.28, false],
      ]) {
        const uLeg = new THREE.Mesh(upperLegGeo, mat);
        uLeg.position.set(lx, 0.44, lz);
        uLeg.rotation.x = isFront ? 0.08 : -0.14;
        animal.add(uLeg);

        const lLeg = new THREE.Mesh(lowerLegGeo, isNilgai ? whiteBellyMat : mat);
        lLeg.position.set(lx, 0.16, lz + (isFront ? 0.02 : -0.04));
        animal.add(lLeg);

        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.04, 6), hoofMat);
        hoof.position.set(lx, 0.02, lz + (isFront ? 0.02 : -0.04));
        animal.add(hoof);
      }

      // Graceful arched neck + white throat/chest stripe
      const neck = new THREE.Mesh(neckGeo, mat);
      neck.position.set(0, 0.98, 0.36);
      neck.rotation.x = 0.42;
      animal.add(neck);

      const throat = new THREE.Mesh(throatGeo, whiteBellyMat);
      throat.position.set(0, 0.94, 0.41);
      throat.rotation.x = 0.42;
      animal.add(throat);

      // Sculpted Antelope Head with white eye-rings, dark eyes & alert ears
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.22, 0.5);

      const cranium = new THREE.Mesh(craniumGeo, mat);
      headGroup.add(cranium);

      const snout = new THREE.Mesh(snoutGeo, mat);
      snout.position.set(0, -0.03, 0.14);
      snout.rotation.x = 0.22;
      headGroup.add(snout);

      const chin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.16), whiteBellyMat);
      chin.position.set(0, -0.08, 0.11);
      headGroup.add(chin);

      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(eyeRingGeo, whiteBellyMat);
        ring.position.set(side * 0.085, 0.02, 0.05);
        headGroup.add(ring);

        const pupil = new THREE.Mesh(eyePupilGeo, hoofMat);
        pupil.position.set(side * 0.105, 0.02, 0.06);
        headGroup.add(pupil);

        const ear = new THREE.Mesh(earGeo, mat);
        ear.position.set(side * 0.09, 0.11, -0.04);
        ear.rotation.z = side * -0.55;
        ear.rotation.x = -0.25;
        headGroup.add(ear);
      }

      // Signature corkscrew spiral horns on adult male Blackbucks
      if (isMaleBuck) {
        const hL = new THREE.Mesh(leftHornGeo, hornMat);
        hL.position.set(0, 0.08, -0.02);
        headGroup.add(hL);

        const hR = new THREE.Mesh(rightHornGeo, hornMat);
        hR.position.set(0, 0.08, -0.02);
        headGroup.add(hR);
      }

      animal.add(headGroup);

      vGroup.add(animal);
      const collider = { x: vx + bx, z: vz + bz, r: isNilgai ? 0.58 : 0.42 };
      animalColliders.push(collider);
      animatedAnimals.push({
        mesh: animal,
        head: headGroup,
        collider,
        baseX: bx,
        baseZ: bz,
        vx,
        vz,
        vy,
        rx: 1.6 + rnd() * 2.4,
        rz: 1.4 + rnd() * 2.2,
        speed: 0.35 + rnd() * 0.45,
        phase: rnd() * Math.PI * 2,
      });
    }

    root.add(vGroup);
  }

  // ==========================================
  // 7. AUTHENTIC TALUKA TOWNS (HOUSES, ROOFS & LANDMARKS)
  // ==========================================
  {
    const talukas = PLACES.filter((p) => p.kind === 'taluka');
    const housesPerTaluka = 38;
    const totalHouses = talukas.length * housesPerTaluka + 90;

    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    wallGeo.translate(0, 0.5, 0);
    const roofGeo = new THREE.ConeGeometry(0.82, 0.48, 4);
    roofGeo.rotateY(Math.PI / 4);
    roofGeo.translate(0, 1.24, 0);

    const wallMesh = new THREE.InstancedMesh(wallGeo, wallMat, totalHouses);
    const roofMesh = new THREE.InstancedMesh(roofGeo, roofMat, totalHouses);
    wallMesh.castShadow = true;
    roofMesh.castShadow = true;

    const wallPalette = ['#f3e7d3', '#e5d4b7', '#dfd7c8', '#edd4b8', '#dce4ec', '#f6f1e7'];
    const roofPalette = ['#c95b3c', '#b84b32', '#d47448', '#8c533e', '#d9a45b'];

    const dummy = new THREE.Object3D();
    const wCol = new THREE.Color();
    const rCol = new THREE.Color();
    let idx = 0;
    let seed = 707;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    const waterTankMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 });
    const tankAccentMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6 });

    talukas.forEach((t) => {
      // Shift Palitana town center onto flat Taleti land away from Shatrunjaya hill & ghat
      const cx = t.id === 'taluka-palitana' ? -18.5 : t.x;
      const cz = t.id === 'taluka-palitana' ? 35.5 : t.z;

      // Town center: overhead water tank + small town temple/tower
      const ty = getTerrainHeight(cx, cz);
      if (ty >= 0.4) {
        const centerGroup = new THREE.Group();
        centerGroup.position.set(cx, ty, cz);

        // Overhead village/town water tank
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.2, 6), waterTankMat);
        leg.position.set(1.6, 1.1, -1.2);
        centerGroup.add(leg);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 0.9, 8), tankAccentMat);
        bowl.position.set(1.6, 2.5, -1.2);
        centerGroup.add(bowl);
        obstacles.push({ x: cx + 1.6, z: cz - 1.2, r: 0.85 });

        // Local town temple spire / clock tower
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.6), creamStoneMat);
        base.position.set(-1.4, 0.65, 1.2);
        centerGroup.add(base);
        addShikhara(centerGroup, -1.4, 1.3, 1.2, 0.72, 2.2, marbleMat, goldMat);
        obstacles.push({ x: cx - 1.4, z: cz + 1.2, r: 1.15 });

        // Special regional touches
        if (t.id === 'taluka-sihor') {
          // Sihor Brahma Kund (stepped water tank) & fort wall
          const kund = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 3.2), sandstoneMat);
          kund.position.set(0, 0.2, 3.6);
          centerGroup.add(kund);
          obstacles.push({ x: cx, z: cz + 3.6, r: 1.9 });
          const water = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.4, 2.2),
            new THREE.MeshStandardMaterial({ color: '#1d7fa3', roughness: 0.2 })
          );
          water.position.set(0, 0.22, 3.6);
          centerGroup.add(water);
        } else if (t.id === 'taluka-vallabhipur') {
          // Ancient Maitraka brick-red stupa / university ruin
          const stupa = new THREE.Mesh(
            new THREE.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: '#a84a32', roughness: 0.85 })
          );
          stupa.position.set(0, 0.2, -3.5);
          centerGroup.add(stupa);
          obstacles.push({ x: cx, z: cz - 3.5, r: 1.6 });
        }

        root.add(centerGroup);
      }

      // Houses & multi-story makan around the taluka (never on rivers, roads, hill slopes, or other houses)
      const placedTownHouses = [
        [cx, cz],
        [cx + 1.6, cz - 1.2],
        [cx - 1.4, cz + 1.2],
        ...(t.id === 'taluka-mahuva' ? occupiedCoords.filter(([ox, oz]) => Math.hypot(ox - cx, oz - cz) < 20) : []),
      ];
      let placedForTaluka = 0;
      const targetForTaluka = t.id === 'taluka-mahuva' ? 115 : housesPerTaluka;
      for (let j = 0; j < 520 && placedForTaluka < targetForTaluka; j++) {
        const a = rnd() * Math.PI * 2;
        const r = t.id === 'taluka-mahuva' ? 6.0 + Math.sqrt(rnd()) * 14.5 : 2.8 + Math.sqrt(rnd()) * 9.5;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (Math.hypot(x + 36.12, z - 57.12) < 19.0) continue; // keep all houses off Shatrunjaya hill & ghat
        if (Math.hypot(x + 25.2, z - 44.8) < 5.0) continue; // keep Taleti entrance clear
        if (!isClearForHouse(x, z, placedTownHouses, 1.85)) continue;
        const y = getTerrainHeight(x, z);

        const w = 1.3 + rnd() * 1.2;
        const d = 1.3 + rnd() * 1.2;
        const h = 1.3 + rnd() * 2.1;

        dummy.position.set(x, y - 0.1, z);
        dummy.rotation.set(0, (rnd() - 0.5) * 0.6, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();

        wallMesh.setMatrixAt(idx, dummy.matrix);
        roofMesh.setMatrixAt(idx, dummy.matrix);
        wallMesh.setColorAt(idx, wCol.set(wallPalette[(rnd() * wallPalette.length) | 0]));
        roofMesh.setColorAt(idx, rCol.set(roofPalette[(rnd() * roofPalette.length) | 0]));
        placedTownHouses.push([x, z]);
        occupiedCoords.push([x, z]);
        obstacles.push({ x, z, r: 1.1 });
        placedForTaluka++;
        idx++;
      }
    });

    wallMesh.count = idx;
    roofMesh.count = idx;
    root.add(wallMesh, roofMesh);
  }

  // ==========================================
  // 8. MAHUVA BHAVANI BEACH & COCONUT PALM TREES
  // ==========================================
  {
    const beachGroup = new THREE.Group();
    const sandMat = new THREE.MeshStandardMaterial({ color: '#f3df9e', roughness: 0.92 });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#7c5338', roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#2e8b3c', roughness: 0.72, side: THREE.DoubleSide });
    const coconutMat = new THREE.MeshStandardMaterial({ color: '#4a2e16', roughness: 0.85 });
    const umbrellaColors = ['#ef4444', '#0ea5e9', '#f59e0b', '#ec4899'];

    // Sandy beach promenade along Mahuva coast (z = 226..258)
    for (let bz = 226; bz <= 258; bz += 4.5) {
      const cx = getCoastX(bz);
      const bx = cx - 4.8;
      const by = Math.max(0.25, getTerrainHeight(bx, bz));
      const pad = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.35, 5.0), sandMat);
      pad.position.set(bx, by - 0.05, bz);
      pad.rotation.y = -0.55;
      beachGroup.add(pad);
    }

    // Colorful Beach Umbrellas & Loungers on Mahuva Bhavani Beach
    for (let u = 0; u < 6; u++) {
      const uz = 228 + u * 4.6;
      const ux = getCoastX(uz) - 3.6;
      const uy = Math.max(0.3, getTerrainHeight(ux, uz));
      const umb = new THREE.Group();
      umb.position.set(ux, uy, uz);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), marbleMat);
      pole.position.y = 0.75;
      umb.add(pole);

      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 0.45, 8),
        new THREE.MeshStandardMaterial({ color: umbrellaColors[u % umbrellaColors.length], roughness: 0.6 })
      );
      canopy.position.y = 1.55;
      canopy.castShadow = true;
      umb.add(canopy);

      const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 1.25), marbleMat);
      lounger.position.set(0.6, 0.12, 0);
      lounger.rotation.y = -0.5;
      umb.add(lounger);
      beachGroup.add(umb);
    }

    // Helper to build a lush 3D Coconut Palm Tree
    const frondGeo = new THREE.ConeGeometry(0.32, 2.2, 4);
    frondGeo.rotateX(Math.PI / 2.2);
    frondGeo.translate(0, 0, 1.05);

    const addCoconutPalm = (px, pz, scale = 1) => {
      const cx = getCoastX(pz);
      if (px > cx - 1.8) return;
      if (isOnRoadOrRiver(px, pz, 2.6, 2.6)) return;
      const py = getTerrainHeight(px, pz);
      if (py < 0.35) return;

      const palm = new THREE.Group();
      palm.position.set(px, py - 0.05, pz);
      palm.scale.setScalar(scale);

      // Curved slender trunk (3 segments)
      for (let s = 0; s < 3; s++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14 - s * 0.025, 0.18 - s * 0.025, 1.25, 6),
          palmTrunkMat
        );
        seg.position.set(s * 0.14, 0.6 + s * 1.15, 0);
        seg.rotation.z = -0.08 * (s + 1);
        seg.castShadow = true;
        palm.add(seg);
      }

      const crown = new THREE.Group();
      crown.position.set(0.35, 3.55, 0);
      for (let f = 0; f < 7; f++) {
        const frond = new THREE.Mesh(frondGeo, palmLeafMat);
        frond.rotation.y = (f / 7) * Math.PI * 2;
        frond.rotation.x = 0.25 + (f % 2) * 0.18;
        frond.castShadow = true;
        crown.add(frond);
      }
      // Cluster of coconuts under the fronds
      for (let c = 0; c < 3; c++) {
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), coconutMat);
        const ca = (c / 3) * Math.PI * 2;
        nut.position.set(Math.cos(ca) * 0.18, -0.15, Math.sin(ca) * 0.18);
        crown.add(nut);
      }
      palm.add(crown);
      beachGroup.add(palm);
    };

    // Beachside Coconut Palms strictly along the sandy coast (outside Mahuva town houses)
    let pSeed = 515;
    const pRnd = () => ((pSeed = (pSeed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 36; i++) {
      const pz = 224 + pRnd() * 38;
      const px = getCoastX(pz) - 3.2 - pRnd() * 7.0;
      if (Math.hypot(px + 63.84, pz - 238.84) < 21.5) continue; // keep out of Mahuva city & houses
      addCoconutPalm(px, pz, 0.85 + pRnd() * 0.45);
    }

    // Separate Organized Coconut Vadi (Orchard Farms) well outside Mahuva town houses
    const vadis = [
      { ox: -116, oz: 214, rows: 4, cols: 6, step: 3.6 },
      { ox: -34, oz: 192, rows: 4, cols: 5, step: 3.6 },
    ];
    vadis.forEach((vadi) => {
      // Farm soil patch + small farmer hut (vadi ni ordi)
      const vy = Math.max(0.4, getTerrainHeight(vadi.ox + 6, vadi.oz + 5));
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(vadi.cols * vadi.step + 2, 0.2, vadi.rows * vadi.step + 2),
        new THREE.MeshStandardMaterial({ color: '#4d7c36', roughness: 0.92 })
      );
      soil.position.set(vadi.ox + (vadi.cols - 1) * vadi.step * 0.5, vy - 0.04, vadi.oz + (vadi.rows - 1) * vadi.step * 0.5);
      beachGroup.add(soil);

      const hut = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.1, 1.6),
        new THREE.MeshStandardMaterial({ color: '#f3e7d3', roughness: 0.85 })
      );
      hut.position.set(vadi.ox - 1.2, vy + 0.55, vadi.oz - 1.2);
      beachGroup.add(hut);
      const hutRoof = new THREE.Mesh(
        new THREE.ConeGeometry(1.3, 0.7, 4),
        new THREE.MeshStandardMaterial({ color: '#c95b3c', roughness: 0.8 })
      );
      hutRoof.rotation.y = Math.PI / 4;
      hutRoof.position.set(vadi.ox - 1.2, vy + 1.4, vadi.oz - 1.2);
      beachGroup.add(hutRoof);

      for (let r = 0; r < vadi.rows; r++) {
        for (let c = 0; c < vadi.cols; c++) {
          const px = vadi.ox + c * vadi.step + (pRnd() - 0.5) * 0.4;
          const pz = vadi.oz + r * vadi.step + (pRnd() - 0.5) * 0.4;
          addCoconutPalm(px, pz, 0.95 + pRnd() * 0.35);
        }
      }
    });
    // A few coconut palms along Koliyak / Ghogha coast too
    for (let i = 0; i < 8; i++) {
      const pz = 8 + i * 2.8;
      const px = getCoastX(pz) - 4.5 - pRnd() * 5;
      addCoconutPalm(px, pz, 0.85 + pRnd() * 0.35);
    }

    root.add(beachGroup);
  }

  return {
    root,
    occupiedCoords,
    obstacles,
    animalColliders,
    getFerryPosition(out) {
      if (!roroFerry) return false;
      out.copy(roroFerry.mesh.position);
      out.y += 8.6;
      return true;
    },
    setDarshanActive(active) {
      if (!nishDarshan) return;
      nishDarshan.active = Boolean(active);
      if (active) {
        nishDarshan.burstTimer = 4.0;
      } else {
        nishDarshan.garlands.forEach((g) => (g.visible = false));
        nishDarshan.bilipatras.forEach((b) => (b.visible = false));
      }
    },
    offerGarland() {
      if (!nishDarshan) return;
      nishDarshan.garlands.forEach((g) => (g.visible = true));
      nishDarshan.burstTimer = 3.5;
    },
    offerBilipatra() {
      if (!nishDarshan) return;
      nishDarshan.bilipatras.forEach((b) => (b.visible = true));
    },
    triggerPetalShower() {
      if (!nishDarshan) return;
      nishDarshan.burstTimer = 4.0;
    },
    setTimeOfDay(mode) {
      if (lighthouseBeam) {
        lighthouseBeam.mat.opacity = mode === 'night' ? 0.36 : mode === 'sunset' ? 0.24 : 0.08;
      }
      goldMat.emissive.set(mode === 'night' ? '#b45309' : '#000000');
      goldMat.emissiveIntensity = mode === 'night' ? 0.55 : 0;
      const winGlow = mode === 'night' ? 1.15 : mode === 'sunset' ? 0.5 : 0;
      bMat.emissiveIntensity = winGlow;
      wallMat.emissiveIntensity = winGlow;
    },
    update(time) {
      if (lighthouseBeam) {
        lighthouseBeam.pivot.rotation.y = time * 0.9;
      }
      // Flutter all temple saffron flags (dhaja) continuously in the wind
      for (const wf of wavingFlags) {
        const pos = wf.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const lx = pos.getX(i);
          const waveAmp = Math.max(0, (lx + 1.2) * 0.12);
          pos.setZ(i, Math.sin(lx * 3.8 - time * 6.5 + wf.phase) * waveAmp);
        }
        pos.needsUpdate = true;
      }
      if (nishDarshan) {
        const showPetals = nishDarshan.active || nishDarshan.burstTimer > 0;
        if (nishDarshan.burstTimer > 0) nishDarshan.burstTimer = Math.max(0, nishDarshan.burstTimer - 0.016);
        const targetGlow = nishDarshan.active ? 3.2 + Math.sin(time * 6) * 0.5 : 0;
        nishDarshan.light.intensity += (targetGlow - nishDarshan.light.intensity) * 0.1;
        for (const pt of nishDarshan.petals) {
          pt.mesh.visible = showPetals;
          if (showPetals) {
            const cycle = (time * pt.speed + pt.phase) % 2.6;
            const y = 3.2 - cycle * 1.05;
            const sway = Math.sin(time * 2.4 + pt.phase) * 0.35;
            pt.mesh.position.set(
              Math.cos(pt.ang + time * 0.35) * pt.rad + sway,
              Math.max(0.45, y),
              Math.sin(pt.ang + time * 0.35) * pt.rad
            );
            pt.mesh.rotation.set(time * 2.2 + pt.phase, time * 1.7, 0);
          }
        }
      }
      for (const a of animatedAnimals) {
        const t = time * a.speed + a.phase;
        const nx = a.baseX + Math.sin(t) * a.rx;
        const nz = a.baseZ + Math.cos(t * 0.85) * a.rz;
        const dx = Math.cos(t) * a.rx * a.speed;
        const dz = -Math.sin(t * 0.85) * a.rz * a.speed * 0.85;
        const ny = getTerrainHeight(a.vx + nx, a.vz + nz) - a.vy;
        const bounce = Math.abs(Math.sin(t * 6.0)) * 0.08;
        a.mesh.position.set(nx, ny + bounce, nz);
        a.mesh.rotation.y = Math.atan2(dx, dz);
        if (a.collider) {
          a.collider.x = a.vx + nx;
          a.collider.z = a.vz + nz;
        }
        if (a.head) {
          a.head.rotation.x = Math.sin(t * 2.2) * 0.14;
        }
      }

      // Slowly & smoothly sail Ghogha <-> Hazira Ro-Ro Ferry across Gulf of Khambhat
      if (roroFerry) {
        const cycle = (time * 0.022) % 2; // ~90s round-trip (45s each way)
        const raw = cycle <= 1 ? cycle : 2 - cycle;
        // Brief pause at both ports, smooth ease-in-out in between
        const clamped = Math.min(1, Math.max(0, (raw - 0.06) / 0.88));
        const smooth = clamped * clamped * (3 - 2 * clamped);
        const dir = cycle <= 1 ? 1 : -1;

        const sx = 172;
        const sz = -6;
        const ex = 296;
        const ez = 126;
        const fx = sx + (ex - sx) * smooth;
        const fz = sz + (ez - sz) * smooth;
        const bob = Math.sin(time * 2.1) * 0.12;

        roroFerry.mesh.position.set(fx, 0.25 + bob, fz);
        const ang = Math.atan2(ex - sx, ez - sz);
        roroFerry.mesh.rotation.y = dir > 0 ? ang : ang + Math.PI;
        roroFerry.wake.visible = clamped > 0.02 && clamped < 0.98;

        // Animate rising & drifting smoke puffs from both steamer chimneys
        for (const p of roroFerry.smokePuffs) {
          const t = (time * 0.42 + p.offset) % 1;
          const sc = 0.65 + t * 2.4;
          p.mesh.position.set(
            Math.sin(time * 1.5 + p.offset * 6) * 0.3,
            6.45 + t * 4.8,
            p.baseZ - t * 5.6
          );
          p.mesh.scale.setScalar(sc);
          p.mat.opacity = (1 - t) * 0.55;
        }
      }

      // Animate Alang Ship Breaking Yard: ALL cranes active, small port boats, cutting, breaking & smashing!
      if (alangYard) {
        for (const cr of alangYard.alangCranes || []) {
          const swing = Math.sin(time * cr.speed + cr.phase);
          cr.boomPivot.rotation.y = swing * 0.95;
          const drop = 1.0 + (Math.cos(time * cr.speed * 2 + cr.phase) * 0.5 + 0.5) * 1.7;
          cr.cable.scale.y = drop / 2.8;
          cr.cable.position.y = -drop * 0.5;
          cr.liftedPlate.position.y = -drop - 0.18;
          cr.liftedPlate.rotation.y = time * 0.4 + cr.phase;
        }
        for (const sb of alangYard.smallBoats || []) {
          sb.mesh.position.y = 0.12 + Math.sin(time * 2.2 + sb.phase) * 0.06;
          sb.mesh.rotation.z = Math.sin(time * 1.8 + sb.phase) * 0.05;
          sb.mesh.rotation.x = Math.cos(time * 1.5 + sb.phase) * 0.04;
        }

        // 3.2-second synchronized ship-breaking cycle:
        // Stage 0 (0.00-0.42): Gas cutter slices steel & sparks fly ('cut')
        // Stage 1 (0.42-0.66): Sledgehammer strikes & steel chunk breaks loose ('break')
        // Stage 2 (0.66-0.90): Steel chunk crashes onto scrap pile & scatters into pieces ('smash')
        // Stage 3 (0.90-1.00): Brief pause before next cut
        const cyc = (time * 0.31) % 1;
        const stage = cyc < 0.42 ? 0 : cyc < 0.66 ? 1 : cyc < 0.9 ? 2 : 3;
        if (stage !== alangYard.lastStage) {
          alangYard.lastStage = stage;
          if (stage === 0) walkAudio.playAlangSynced('cut');
          else if (stage === 1) walkAudio.playAlangSynced('break');
          else if (stage === 2) walkAudio.playAlangSynced('smash');
        }

        const cuttingActive = stage === 0;
        alangYard.torchGlow.visible = cuttingActive;
        alangYard.sparkLight.intensity = cuttingActive
          ? 2.8 + Math.sin(time * 32) * 1.1
          : 1.4 + Math.sin(time * 24) * 0.6;
        if (cuttingActive) {
          const flicker = 0.8 + Math.sin(time * 28) * 0.25 + Math.cos(time * 43) * 0.15;
          alangYard.torchGlow.scale.setScalar(Math.max(0.55, flicker));
          alangYard.cArmPivot.rotation.y = Math.sin(time * 9) * 0.25;
        } else {
          alangYard.cArmPivot.rotation.y = 0;
        }

        for (const s of alangYard.sparks) {
          s.mesh.visible = cuttingActive;
          if (cuttingActive) {
            const st = (time * 2.6 + s.phase) % 1;
            s.mesh.position.set(
              1.75 + s.vx * st,
              2.2 + st * s.vy - st * st * 2.8,
              0.25 + s.vz * st
            );
            s.mesh.rotation.set(st * 5, st * 4, Math.atan2(s.vx, s.vy));
            s.mat.opacity = 1 - st;
            s.mesh.scale.setScalar(1.15 - st * 0.65);
          }
        }

        // Continuous upper-deck welding sparks on the ship hull so sparks are always flying!
        const deckFlick = 0.75 + Math.sin(time * 34) * 0.3;
        alangYard.deckTorchGlow.scale.setScalar(Math.max(0.5, deckFlick));
        for (const s of alangYard.deckSparks) {
          const st = (time * 2.8 + s.phase) % 1;
          s.mesh.position.set(
            2.55 + s.vx * st,
            2.35 + st * s.vy - st * st * 2.6,
            -0.95 + s.vz * st
          );
          s.mesh.rotation.set(st * 6, st * 3, st * 4);
          s.mat.opacity = 1 - st;
          s.mesh.scale.setScalar(1.1 - st * 0.6);
        }

        // Hammer swing: raises up in stage 0, slams down in stage 1
        if (stage === 0) {
          const lift = -1.75 * Math.min(1, cyc / 0.35);
          alangYard.hammerArmPivot.rotation.x = -0.6 + lift;
          alangYard.hammerLeftArmPivot.rotation.x = -0.6 + lift;
        } else if (stage === 1) {
          const ht = (cyc - 0.42) / 0.24;
          const slam = -2.35 + Math.min(1, ht * 2.2) * 1.85;
          alangYard.hammerArmPivot.rotation.x = slam;
          alangYard.hammerLeftArmPivot.rotation.x = slam;
        } else {
          alangYard.hammerArmPivot.rotation.x = -0.55;
          alangYard.hammerLeftArmPivot.rotation.x = -0.55;
        }

        // Deck welder subtle arm motion, crane signalman waving, and scrap carrier walking
        alangYard.deckCutterArm.rotation.y = Math.sin(time * 5.2) * 0.22;
        alangYard.signalArm.rotation.x = -2.3 + Math.sin(time * 4.5) * 0.35;
        const walkT = time * 0.55;
        const wz = 4.2 + Math.sin(walkT) * 2.4;
        const wDir = Math.cos(walkT) >= 0 ? 0 : Math.PI;
        alangYard.carrier.wg.position.z = wz;
        alangYard.carrier.wg.rotation.y = wDir;
        const stride = Math.sin(time * 5.5) * 0.55;
        alangYard.carrier.leftLegPivot.rotation.x = stride;
        alangYard.carrier.rightLegPivot.rotation.x = -stride;

        // Falling & smashing steel hull chunk ("bhuko")
        const qy = alangYard.quayBaseY;
        if (stage === 0) {
          alangYard.fallingChunk.position.set(0.8, qy + 1.55, 0.8);
          alangYard.fallingChunk.rotation.set(0, 0, 0);
        } else if (stage === 1) {
          const ft = (cyc - 0.42) / 0.24;
          alangYard.fallingChunk.position.set(
            0.8 - ft * 3.0,
            qy + 1.55 - ft * ft * 1.25,
            0.8 + ft * 2.3
          );
          alangYard.fallingChunk.rotation.set(ft * 1.4, ft * 0.8, ft * 1.1);
        } else {
          alangYard.fallingChunk.position.set(-2.2, qy + 0.3, 3.1);
          alangYard.fallingChunk.rotation.set(0.15, 0.4, 0.1);
        }

        // Broken metal pieces scattering on impact in stage 2
        const showPieces = stage === 2;
        const pt = showPieces ? (cyc - 0.66) / 0.24 : 0;
        for (const sp of alangYard.scrapPieces) {
          sp.mesh.visible = showPieces;
          if (showPieces) {
            sp.mesh.position.set(
              -2.2 + sp.vx * pt,
              qy + 0.25 + Math.max(0, Math.sin(pt * Math.PI) * 0.95),
              3.1 + sp.vz * pt
            );
            sp.mesh.rotation.set(pt * 6, pt * 4, pt * 5);
          }
        }

        // Ship-to-Ship Cargo Transfer (Ship 1 -> Ship 2)
        if (alangYard.transferPivot) {
          const tc = (time * 0.14) % 1;
          let yaw = 0.65;
          let drop = 1.2;
          let carrying = true;
          let placed = false;

          if (tc < 0.2) {
            // Lower onto Ship 1, grab cargo, lift up
            const p = tc / 0.2;
            const tri = p < 0.5 ? p * 2 : (1 - p) * 2;
            drop = 1.2 + tri * 2.4;
            carrying = p >= 0.45;
            placed = false;
          } else if (tc < 0.5) {
            // Swing cargo across from Ship 1 (+0.65) to Ship 2 (-0.63)
            const p = (tc - 0.2) / 0.3;
            const sm = p * p * (3 - 2 * p);
            yaw = 0.65 + (-0.63 - 0.65) * sm;
            drop = 1.2;
            carrying = true;
            placed = false;
          } else if (tc < 0.7) {
            // Lower onto Ship 2, release cargo, lift empty hook
            const p = (tc - 0.5) / 0.2;
            const tri = p < 0.5 ? p * 2 : (1 - p) * 2;
            yaw = -0.63;
            drop = 1.2 + tri * 2.3;
            carrying = p < 0.5;
            placed = p >= 0.5;
          } else {
            // Swing empty hook back from Ship 2 (-0.63) to Ship 1 (+0.65)
            const p = (tc - 0.7) / 0.3;
            const sm = p * p * (3 - 2 * p);
            yaw = -0.63 + (0.65 + 0.63) * sm;
            drop = 1.2;
            carrying = false;
            placed = p < 0.65;
          }

          alangYard.transferPivot.rotation.y = yaw;
          alangYard.tCable.scale.y = drop / 3.6;
          alangYard.tCable.position.y = -drop * 0.5;
          alangYard.transferCargo.visible = carrying;
          alangYard.transferCargo.position.y = -drop - 0.35;
          alangYard.ship2PlacedCrate.visible = placed;
        }
      }
    },
  };
}
