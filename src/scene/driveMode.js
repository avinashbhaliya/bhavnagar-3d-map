import * as THREE from 'three';
import { getBankTerrainHeight, getCoastX, getTerrainHeight, isInsideBhavnagarDistrict } from './terrain.js';
import { getLakeWaterAt, getRiverFlowAt, getRoadSurfaceOffset, getShatrunjayaSurfaceOffset } from './placementCheck.js';
import { getCarbonPBR, getMetalPBR, getSilkPBR } from './pbrTextures.js';
import { walkAudio } from '../utils/walkAudio.js';

/**
 * Lightweight 3D Arcade Drive Mode (Car or Bike) across Bhavnagar District.
 * Zero heavy physics engine — smooth terrain-following driving + follow camera.
 */
export function createDriveVehicle(scene) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const _camDir = new THREE.Vector3();

  // 1. Sleek Lamborghini-Style Wedge Supercar Model
  const carbonPBR = getCarbonPBR();
  const metalPBR = getMetalPBR();
  const carGroup = new THREE.Group();
  const lamboMat = new THREE.MeshPhysicalMaterial({
    color: '#ff5500',
    roughness: 0.18,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    normalMap: carbonPBR.normalMap,
    roughnessMap: carbonPBR.roughnessMap,
    roughness: 0.46,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: '#0284c7',
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.8,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.75 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    normalMap: metalPBR.normalMap,
    roughnessMap: metalPBR.roughnessMap,
    roughness: 0.22,
    metalness: 0.85,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fef08a',
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Aggressive wedge side profile extruded along X
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-1.35, 0.18); // rear bottom
  wedgeShape.lineTo(1.38, 0.16);  // front splitter
  wedgeShape.lineTo(1.42, 0.34);  // sharp nose tip
  wedgeShape.lineTo(0.45, 0.58);  // low hood -> windshield base
  wedgeShape.lineTo(-0.08, 0.82); // sleek roof apex
  wedgeShape.lineTo(-0.78, 0.68); // fastback engine deck
  wedgeShape.lineTo(-1.35, 0.56); // rear deck
  wedgeShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: 1.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
  bodyGeo.translate(0, 0, -0.62);
  bodyGeo.rotateY(-Math.PI / 2); // orient nose along +Z
  const wedgeBody = new THREE.Mesh(bodyGeo, lamboMat);
  wedgeBody.castShadow = true;
  carGroup.add(wedgeBody);

  // Tinted angular cockpit canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 1.15), glassMat);
  canopy.position.set(0, 0.68, 0.05);
  canopy.rotation.x = 0.18;
  carGroup.add(canopy);

  // Rear carbon-fiber GT wing spoiler + twin endplates
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.34), carbonMat);
  wing.position.set(0, 0.87, -1.25);
  carGroup.add(wing);
  for (const sx of [-0.42, 0.42]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.14), carbonMat);
    strut.position.set(sx, 0.72, -1.22);
    carGroup.add(strut);
  }
  for (const ex of [-0.69, 0.69]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.38), carbonMat);
    endplate.position.set(ex, 0.86, -1.25);
    carGroup.add(endplate);
  }

  // Front carbon splitter, side skirts, side air intakes, side mirrors & rear diffuser fins
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.3), carbonMat);
  splitter.position.set(0, 0.16, 1.32);
  carGroup.add(splitter);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.9), carbonMat);
    skirt.position.set(side * 0.65, 0.17, 0);
    carGroup.add(skirt);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.44), carbonMat);
    intake.position.set(side * 0.63, 0.42, -0.35);
    carGroup.add(intake);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.12), lamboMat);
    mirror.position.set(side * 0.72, 0.62, 0.42);
    carGroup.add(mirror);
  }

  for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.22), carbonMat);
    fin.position.set(fx, 0.2, -1.36);
    carGroup.add(fin);
  }

  // Wide sport wheels + gold alloy rims + brake calipers
  for (const [wx, wz] of [[-0.64, 0.82], [0.64, 0.82], [-0.66, -0.82], [0.66, -0.82]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 14), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    carGroup.add(w);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.24, wz);
    carGroup.add(rim);
  }

  // Angular Y-style LED headlights & glowing quad LED taillights
  const tailGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff1f1f',
    emissive: '#ef4444',
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  for (const hx of [-0.44, 0.44]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.08), headMat);
    hl.position.set(hx, 0.36, 1.38);
    carGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.08), tailGlowMat);
    tl.position.set(hx, 0.46, -1.36);
    carGroup.add(tl);

    // Aero carbon side mirrors
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.09), carbonMat);
    mirror.position.set(hx * 1.56, 0.62, 0.34);
    carGroup.add(mirror);
  }
  // Front carbon aero lip & rear diffuser fins
  const frontAeroLip = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 0.22), carbonMat);
  frontAeroLip.position.set(0, 0.16, 1.36);
  carGroup.add(frontAeroLip);
  for (const dfx of [-0.36, -0.12, 0.12, 0.36]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.2), carbonMat);
    fin.position.set(dfx, 0.18, -1.35);
    carGroup.add(fin);
  }
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.06), tailGlowMat);
  tailBar.position.set(0, 0.46, -1.36);
  carGroup.add(tailBar);

  // Twin rear titanium exhaust pipes + animated supercar nitro flame & gas puffs
  const exhaustMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    normalMap: metalPBR.normalMap,
    roughnessMap: metalPBR.roughnessMap,
    metalness: 0.88,
    roughness: 0.18,
  });
  const nitroFlames = [];
  const exhaustPuffs = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 3.0,
    transparent: true,
    opacity: 0.9,
    roughness: 0.1,
  });
  for (const ex of [-0.26, 0.26]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.24, -1.4);
    carGroup.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.55, 8), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(ex, 0.24, -1.72);
    flame.visible = false;
    carGroup.add(flame);
    nitroFlames.push(flame);
  }
  for (let p = 0; p < 8; p++) {
    const pMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.45 });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), pMat);
    puff.visible = false;
    carGroup.add(puff);
    exhaustPuffs.push({ mesh: puff, mat: pMat, offset: p / 8, side: p % 2 === 0 ? -0.26 : 0.26 });
  }
  carGroup.scale.setScalar(0.58);
  root.add(carGroup);

  // 2. Sculpted Ninja / Ducati Style Superbike + Full-Limb Tucked Rider
  const bikeGroup = new THREE.Group();
  const bikeRedMat = new THREE.MeshPhysicalMaterial({
    color: '#dc2626',
    roughness: 0.18,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    normalMap: carbonPBR.normalMap,
    roughness: 0.45,
    metalness: 0.5,
  });
  const rimGoldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    normalMap: metalPBR.normalMap,
    roughness: 0.22,
    metalness: 0.85,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    normalMap: metalPBR.normalMap,
    roughness: 0.22,
    metalness: 0.88,
  });
  const riderSuitMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55 });
  const riderJeanMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 });

  // Wide racing tires + alloy rims + brake discs + mudguard fenders
  for (const [wz, r] of [[0.84, 0.29], [-0.82, 0.3]]) {
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.18, 16), wheelMat);
    bw.rotation.z = Math.PI / 2;
    bw.position.set(0, r, wz);
    bikeGroup.add(bw);

    const bRim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.2, 10), rimGoldMat);
    bRim.rotation.z = Math.PI / 2;
    bRim.position.set(0, r, wz);
    bikeGroup.add(bRim);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.21, 10), discMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(0, r, wz);
    bikeGroup.add(disc);
  }

  // Front mudguard fender & rear tire hugger
  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.36), bikeRedMat);
  frontFender.position.set(0, 0.58, 0.78);
  frontFender.rotation.x = 0.22;
  bikeGroup.add(frontFender);

  // Twin upside-down gold front forks
  for (const fx of [-0.1, 0.1]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.82, 8), rimGoldMat);
    fork.position.set(fx, 0.62, 0.64);
    fork.rotation.x = -0.46;
    bikeGroup.add(fork);
  }

  // Exposed dark engine block & trellis frame
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.68), frameMat);
  engine.position.set(0, 0.44, 0.08);
  bikeGroup.add(engine);

  // Sculpted aerodynamic Ninja side fairing + curved fuel tank + upswept tail (ExtrudeGeometry)
  const bikeProfile = new THREE.Shape();
  bikeProfile.moveTo(-0.88, 0.86); // sharp tail tip
  bikeProfile.lineTo(-0.34, 0.72); // rider seat dip
  bikeProfile.quadraticCurveTo(0.08, 0.96, 0.42, 0.88); // sculpted fuel tank hump
  bikeProfile.lineTo(0.92, 0.74); // aggressive nose cowl
  bikeProfile.lineTo(0.76, 0.52); // lower nose air intake
  bikeProfile.lineTo(0.22, 0.34); // belly pan
  bikeProfile.lineTo(-0.18, 0.42); // mid fairing cutout
  bikeProfile.lineTo(-0.56, 0.66); // under-tail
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
  const fairing = new THREE.Mesh(bikeBodyGeo, bikeRedMat);
  fairing.castShadow = true;
  bikeGroup.add(fairing);

  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.34), glassMat);
  windscreen.position.set(0, 0.92, 0.68);
  windscreen.rotation.x = -0.68;
  bikeGroup.add(windscreen);

  for (const hx of [-0.08, 0.08]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.06), headMat);
    hl.position.set(hx, 0.7, 0.93);
    bikeGroup.add(hl);
  }

  const bikeTailLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.06), tailGlowMat);
  bikeTailLight.position.set(0, 0.84, -0.9);
  bikeGroup.add(bikeTailLight);

  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.72), frameMat);
  swingarm.position.set(0, 0.34, -0.48);
  bikeGroup.add(swingarm);

  const sportSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.44), frameMat);
  sportSeat.position.set(0, 0.78, -0.18);
  bikeGroup.add(sportSeat);

  for (const ex of [-0.14, 0.14]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.54, 8), discMat);
    pipe.rotation.x = Math.PI / 2.3;
    pipe.position.set(ex, 0.48, -0.66);
    bikeGroup.add(pipe);

    const bMirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.07), frameMat);
    bMirror.position.set(ex * 2.1, 0.98, 0.62);
    bikeGroup.add(bMirror);
  }

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.045, 0.06), frameMat);
  handleBar.position.set(0, 0.87, 0.46);
  bikeGroup.add(handleBar);

  // Side kickstand (hidden while riding, visible when parked empty!)
  const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6), frameMat);
  kickstand.name = 'kickstand';
  kickstand.position.set(-0.18, 0.2, -0.1);
  kickstand.rotation.z = -0.42;
  kickstand.visible = false;
  bikeGroup.add(kickstand);

  // Full-Limb Tucked Rider (torso + arms gripping handlebars + bent legs on footpegs + helmet)
  const bikeRiderGroup = new THREE.Group();
  bikeRiderGroup.name = 'bikeRider';
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.22), riderSuitMat);
  torso.position.set(0, 1.02, -0.02);
  torso.rotation.x = 0.68;
  bikeRiderGroup.add(torso);

  // Arms reaching forward to handlebars + legs gripping tank to footpegs
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.34, 8), riderSuitMat);
    upperArm.position.set(side * 0.2, 1.04, 0.16);
    upperArm.rotation.set(1.05, 0, side * -0.18);
    bikeRiderGroup.add(upperArm);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.3, 8), riderSuitMat);
    foreArm.position.set(side * 0.25, 0.92, 0.36);
    foreArm.rotation.set(1.35, 0, side * -0.12);
    bikeRiderGroup.add(foreArm);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.36, 8), riderJeanMat);
    thigh.position.set(side * 0.16, 0.72, 0.02);
    thigh.rotation.set(-0.95, 0, side * 0.15);
    bikeRiderGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.36, 8), riderJeanMat);
    shin.position.set(side * 0.18, 0.48, -0.04);
    shin.rotation.set(0.38, 0, 0);
    bikeRiderGroup.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.18), frameMat);
    boot.position.set(side * 0.18, 0.33, -0.12);
    bikeRiderGroup.add(boot);
  }

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), helmetMat);
  helmet.position.set(0, 1.24, 0.22);
  bikeRiderGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), glassMat);
  visor.position.set(0, 1.23, 0.34);
  bikeRiderGroup.add(visor);
  bikeGroup.add(bikeRiderGroup);

  bikeGroup.scale.setScalar(0.58);
  bikeGroup.visible = false;
  root.add(bikeGroup);

  // 3. Organic Soft-Round Human Explorer Avatar (SSS skin, silk cloth, soft face key light)
  const silkPBR = getSilkPBR();
  const personGroup = new THREE.Group();
  const shirtMat = new THREE.MeshPhysicalMaterial({
    color: '#2563eb',
    normalMap: silkPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: silkPBR.roughnessMap,
    roughness: 0.32,
    metalness: 0.08,
    sheen: 1.0,
    sheenColor: new THREE.Color('#93c5fd'),
    sheenRoughness: 0.25,
  });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: '#1d4ed8',
    normalMap: silkPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: silkPBR.roughnessMap,
    roughness: 0.34,
    metalness: 0.08,
    sheen: 1.0,
    sheenColor: new THREE.Color('#bfdbfe'),
    sheenRoughness: 0.28,
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.78 });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: '#c68642',
    roughness: 0.48,
    metalness: 0.0,
    sheen: 0.45,
    sheenColor: new THREE.Color('#ffb38a'),
    sheenRoughness: 0.58,
    emissive: new THREE.Color('#3b1508'),
    emissiveIntensity: 0.16,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  const smileMat = new THREE.MeshBasicMaterial({ color: '#7c2d12' });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });

  // Smooth sculpted LatheGeometry torso (collar -> sloped shoulders -> chest -> tapered waist, zero seams)
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.27),
    new THREE.Vector2(0.068, 0.27),
    new THREE.Vector2(0.16, 0.24),
    new THREE.Vector2(0.205, 0.18),
    new THREE.Vector2(0.19, 0.04),
    new THREE.Vector2(0.148, -0.14),
    new THREE.Vector2(0.155, -0.25),
    new THREE.Vector2(0.0, -0.25),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 14);
  torsoGeo.scale(1.14, 1, 0.7);
  const pTorso = new THREE.Mesh(torsoGeo, shirtMat);
  pTorso.position.set(0, 1.14, 0);
  pTorso.castShadow = true;
  personGroup.add(pTorso);

  // Pelvis / Shorts waist
  const pelvisGeo = new THREE.CylinderGeometry(0.155, 0.165, 0.18, 12);
  pelvisGeo.scale(1.12, 1, 0.72);
  const pPelvis = new THREE.Mesh(pelvisGeo, shortsMat);
  pPelvis.position.set(0, 0.83, 0);
  personGroup.add(pPelvis);

  // Neck + Sculpted oval Head + Eyes + Smile + Natural Hair
  const pNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.065, 0.14, 10), skinMat);
  pNeck.position.set(0, 1.46, 0);
  personGroup.add(pNeck);

  const pHeadGeo = new THREE.SphereGeometry(0.138, 20, 16);
  pHeadGeo.scale(0.89, 1.07, 0.95);
  const pHead = new THREE.Mesh(pHeadGeo, skinMat);
  pHead.position.set(0, 1.62, 0.01);
  pHead.castShadow = true;
  personGroup.add(pHead);

  // Soft rounded nose & warm face key light
  const pNose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
  pNose.scale.set(0.8, 1.15, 1.1);
  pNose.position.set(0, 1.605, 0.136);
  personGroup.add(pNose);

  const faceKeyLight = new THREE.PointLight('#fff1e0', 0.9, 2.4, 2.0);
  faceKeyLight.position.set(0.24, 1.82, 0.52);
  personGroup.add(faceKeyLight);

  for (const ex of [-0.044, 0.044]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), eyeMat);
    eye.position.set(ex, 1.64, 0.125);
    personGroup.add(eye);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.015), smileMat);
  mouth.position.set(0, 1.565, 0.125);
  personGroup.add(mouth);

  const pHairGeo = new THREE.SphereGeometry(0.145, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  pHairGeo.scale(0.9, 1.05, 0.98);
  const pHair = new THREE.Mesh(pHairGeo, hairMat);
  pHair.position.set(0, 1.645, -0.01);
  pHair.rotation.x = -0.22;
  personGroup.add(pHair);

  const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.09, 4, 8), hairMat);
  backHair.scale.set(1.3, 1, 0.65);
  backHair.position.set(0, 1.57, -0.085);
  personGroup.add(backHair);

  // Articulated Organic Legs (capsule thigh + capsule calf + rounded sneaker)
  const makeHumanLeg = (xOff) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.22, 5, 8), shortsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    pivot.add(thigh);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.28, 5, 8), skinMat);
    calf.position.y = -0.5;
    calf.castShadow = true;
    pivot.add(calf);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.72, 0.035);
    pivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.19), soleMat);
    sole.position.set(0, -0.76, 0.035);
    pivot.add(sole);

    return pivot;
  };

  const leftLegPivot = makeHumanLeg(-0.098);
  const rightLegPivot = makeHumanLeg(0.098);
  personGroup.add(leftLegPivot, rightLegPivot);

  // Articulated Organic Arms (capsule sleeve + forearm + rounded hand)
  const makeHumanArm = (xOff, side) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 1.35, 0);
    pivot.rotation.z = side * 0.08;

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.1, 4, 8), sleeveMat);
    sleeve.position.y = -0.08;
    pivot.add(sleeve);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.34, 5, 8), skinMat);
    arm.position.y = -0.34;
    arm.castShadow = true;
    pivot.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    hand.position.y = -0.56;
    pivot.add(hand);

    return pivot;
  };

  const leftArmPivot = makeHumanArm(-0.21, -1);
  const rightArmPivot = makeHumanArm(0.21, 1);
  personGroup.add(leftArmPivot, rightArmPivot);

  personGroup.scale.setScalar(0.55);
  personGroup.visible = false;
  root.add(personGroup);

  // Ejected NPC Driver figure for GTA-style carjacking
  const ejectedGroup = personGroup.clone();
  ejectedGroup.visible = false;
  scene.add(ejectedGroup);
  const ejectedState = {
    timer: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    phase: 0,
  };

  // Persistent parked Car / Bike when player exits into Walk mode
  const parkedGroup = new THREE.Group();
  parkedGroup.visible = false;
  const parkedCar = carGroup.clone();
  const parkedCarMat = lamboMat.clone();
  parkedCar.traverse((obj) => {
    if (obj.isMesh && obj.material === lamboMat) {
      obj.material = parkedCarMat;
    }
  });
  const parkedBike = bikeGroup.clone();
  const parkedRider = parkedBike.getObjectByName('bikeRider');
  if (parkedRider) parkedRider.visible = false;
  const parkedStand = parkedBike.getObjectByName('kickstand');
  if (parkedStand) parkedStand.visible = true;
  parkedBike.rotation.z = -0.14;
  parkedGroup.add(parkedCar, parkedBike);
  scene.add(parkedGroup);
  const parked = {
    active: false,
    type: 'car',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    color: '#ff5500',
  };

  // Soft ground contact shadow under player for crisp grounded look
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.25, 16),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  // Input state
  const input = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, joyX: 0, joyY: 0 };
  const state = {
    active: false,
    vehicle: 'car', // 'car' | 'bike' | 'person'
    firstPerson: false,
    pos: new THREE.Vector3(144.15, 1.5, 11.24),
    yaw: -0.08,
    speed: 0,
    jumpY: 0,
    jumpVy: 0,
    walkPhase: 0,
    smoothY: 2.4,
    camPos: new THREE.Vector3(),
    camTarget: new THREE.Vector3(),
    camInit: false,
    hitTimer: 0,
    hitCooldown: 0,
    knockVx: 0,
    knockVz: 0,
    darshanPhase: 'none', // 'none' | 'walking' | 'praying'
    onDarshanArrive: null,
  };

  const syncVisibility = () => {
    carGroup.visible = state.vehicle === 'car';
    bikeGroup.visible = state.vehicle === 'bike';
    personGroup.visible = state.vehicle === 'person' && !state.firstPerson;
  };

  let staticObstacles = [];
  let dynamicObstacles = [];
  let trafficObstacles = [];
  let animalObstacles = [];
  let peopleHitHandler = null;

  return {
    setStaticObstacles(list) {
      staticObstacles = Array.isArray(list) ? list : [];
    },
    setDynamicObstacles(list) {
      dynamicObstacles = Array.isArray(list) ? list : [];
    },
    setTrafficObstacles(list) {
      trafficObstacles = Array.isArray(list) ? list : [];
    },
    setAnimalObstacles(list) {
      animalObstacles = Array.isArray(list) ? list : [];
    },
    setPeopleHitHandler(fn) {
      peopleHitHandler = typeof fn === 'function' ? fn : null;
    },
    start(vehicle = 'car', startX = 144.15, startZ = 11.24, startYaw = -0.08, camera = null, controls = null) {
      state.active = true;
      state.vehicle = vehicle;
      const gy = Math.max(0.5, getTerrainHeight(startX, startZ));
      state.pos.set(startX, gy, startZ);
      state.smoothY = gy;
      state.camInit = false;
      state.yaw = startYaw;
      state.speed = 0;
      state.jumpY = 0;
      state.jumpVy = 0;
      state.hitTimer = 0;
      state.hitCooldown = 0;
      state.knockVx = 0;
      state.knockVz = 0;
      personGroup.rotation.set(0, 0, 0);
      syncVisibility();
      root.visible = true;
      if (!state.firstPerson && camera && controls) {
        const isP = vehicle === 'person';
        const dist = isP ? 8.2 : 9.0;
        const height = isP ? 4.2 : 4.6;
        const prevDamp = controls.enableDamping;
        controls.enableDamping = false;
        controls.target.set(startX, gy + 0.95, startZ);
        camera.position.set(
          startX - Math.sin(startYaw) * dist,
          gy + height,
          startZ - Math.cos(startYaw) * dist
        );
        controls.update();
        controls.enableDamping = prevDamp;
        state.camInit = true;
      }
    },
    setVehicle(vehicle, camera = null, controls = null) {
      const prev = state.vehicle;
      if (vehicle === 'person' && (prev === 'car' || prev === 'bike') && state.active) {
        // Leave the car/bike parked right where the player exited!
        parked.active = true;
        parked.type = prev;
        parked.x = state.pos.x;
        parked.y = state.pos.y;
        parked.z = state.pos.z;
        parked.yaw = state.yaw;
        parked.color = '#' + lamboMat.color.getHexString();
        parkedCarMat.color.copy(lamboMat.color);
        parkedCar.visible = prev === 'car';
        parkedBike.visible = prev === 'bike';
        parkedGroup.position.set(parked.x, parked.y, parked.z);
        parkedGroup.rotation.set(0, parked.yaw, 0);
        parkedGroup.visible = true;

        // Step player safely off-road onto the shoulder (left or right side clear of asphalt)
        const leftX = state.pos.x - Math.cos(state.yaw) * 1.85;
        const leftZ = state.pos.z + Math.sin(state.yaw) * 1.85;
        const rightX = state.pos.x + Math.cos(state.yaw) * 1.85;
        const rightZ = state.pos.z - Math.sin(state.yaw) * 1.85;
        const leftSafe = getRoadSurfaceOffset(leftX, leftZ) === 0 && leftX < getCoastX(leftZ) - 1.8;
        const rightSafe = getRoadSurfaceOffset(rightX, rightZ) === 0 && rightX < getCoastX(rightZ) - 1.8;
        if (leftSafe) {
          state.pos.x = leftX;
          state.pos.z = leftZ;
        } else if (rightSafe) {
          state.pos.x = rightX;
          state.pos.z = rightZ;
        } else {
          state.pos.x -= Math.cos(state.yaw) * 2.4;
          state.pos.z += Math.sin(state.yaw) * 2.4;
        }
        state.speed = 0;
      } else if (vehicle === 'car' && prev !== 'car') {
        lamboMat.color.set('#ff5500');
      }
      state.vehicle = vehicle;
      syncVisibility();
      if (!state.firstPerson && camera && controls) {
        const isP = vehicle === 'person';
        const dist = isP ? 8.2 : 9.0;
        const height = isP ? 4.2 : 4.6;
        const prevDamp = controls.enableDamping;
        controls.enableDamping = false;
        controls.target.set(state.pos.x, state.smoothY + 0.95, state.pos.z);
        camera.position.set(
          state.pos.x - Math.sin(state.yaw) * dist,
          state.smoothY + height,
          state.pos.z - Math.cos(state.yaw) * dist
        );
        controls.update();
        controls.enableDamping = prevDamp;
        state.camInit = true;
      }
    },
    setFirstPerson(fp) {
      state.firstPerson = Boolean(fp);
      syncVisibility();
    },
    startDarshanWalk(onArrive) {
      state.active = true;
      state.vehicle = 'person';
      state.firstPerson = false;
      if (Math.hypot(state.pos.x - 150, state.pos.z - 25.76) > 22) {
        const sy = Math.max(0.3, getTerrainHeight(147.5, 25.76));
        state.pos.set(147.5, sy, 25.76);
        state.smoothY = sy;
        state.camInit = false;
      }
      state.darshanPhase = 'walking';
      state.onDarshanArrive = onArrive || null;
      state.speed = 0;
      syncVisibility();
      root.visible = true;
    },
    startDarshanExit(onComplete) {
      if (!state.active || state.vehicle !== 'person') {
        onComplete?.();
        return;
      }
      state.darshanPhase = 'exiting';
      state.onDarshanArrive = onComplete || null;
    },
    stopDarshanWalk() {
      state.darshanPhase = 'none';
      state.onDarshanArrive = null;
    },
    stop() {
      state.active = false;
      state.speed = 0;
      state.jumpY = 0;
      state.jumpVy = 0;
      parked.active = false;
      parkedGroup.visible = false;
      ejectedState.timer = 0;
      ejectedGroup.visible = false;
      walkAudio.stopTraffic();
      walkAudio.stopAlang();
      root.visible = false;
    },
    isActive() {
      return state.active;
    },
    getState() {
      return {
        active: state.active,
        vehicle: state.vehicle,
        x: state.pos.x,
        z: state.pos.z,
        yaw: state.yaw,
      };
    },
    enterNearestVehicle() {
      if (!state.active || state.vehicle !== 'person') return null;

      // 1. Re-enter player's own parked Car or Bike if nearby
      if (parked.active) {
        const dp = Math.hypot(state.pos.x - parked.x, state.pos.z - parked.z);
        if (dp < 4.5) {
          parked.active = false;
          parkedGroup.visible = false;
          lamboMat.color.set(parked.color || '#ff5500');
          state.pos.set(parked.x, parked.y, parked.z);
          state.smoothY = parked.y;
          state.yaw = parked.yaw;
          state.speed = 0;
          state.vehicle = parked.type;
          state.firstPerson = false;
          state.camInit = false;
          syncVisibility();
          return parked.type;
        }
      }

      // 2. Otherwise hijack the nearest moving highway traffic car (GTA style!)
      const nowMs = performance.now();
      let best = null;
      let bestD = 4.8;
      for (let i = 0; i < trafficObstacles.length; i++) {
        const tc = trafficObstacles[i];
        if (!tc || (tc.hijackedUntil && tc.hijackedUntil > nowMs)) continue;
        const d = Math.hypot(state.pos.x - tc.x, state.pos.z - tc.z);
        if (d < bestD) {
          bestD = d;
          best = tc;
        }
      }
      if (!best) return null;

      best.hijackedUntil = nowMs + 25000;
      const carYaw = Number.isFinite(best.yaw) ? best.yaw : state.yaw;
      const vType = best.vehicleType === 'bike' ? 'bike' : 'car';
      if (vType === 'car' && best.color) {
        lamboMat.color.set(best.color);
      } else if (vType === 'bike' && best.color) {
        bikeRedMat.color.set(best.color);
      }

      // Eject the driver/rider out of the left side and make them run away!
      const sideX = -Math.cos(carYaw);
      const sideZ = Math.sin(carYaw);
      ejectedState.x = best.x + sideX * 1.45;
      ejectedState.z = best.z + sideZ * 1.45;
      ejectedState.vx = sideX * 4.4;
      ejectedState.vz = sideZ * 4.4;
      ejectedState.yaw = Math.atan2(sideX, sideZ);
      ejectedState.timer = 4.2;
      ejectedState.phase = 0;
      ejectedGroup.visible = true;

      // Put player in the driver's seat / on the bike!
      const gy = Math.max(0.3, getTerrainHeight(best.x, best.z));
      state.pos.set(best.x, gy, best.z);
      state.smoothY = gy;
      state.yaw = carYaw;
      state.speed = 5.5;
      state.vehicle = vType;
      state.firstPerson = false;
      state.camInit = false;
      syncVisibility();

      walkAudio.playCrash(0.55);
      walkAudio.playOuch();
      return vType;
    },
    setInput(key, val) {
      if (key in input) {
        if (key === 'jump' && val && state.vehicle === 'person' && state.jumpY <= 0.01) {
          state.jumpVy = 8.5;
        }
        input[key] = val;
      }
    },
    setJoystick(x, y) {
      input.joyX = Math.max(-1, Math.min(1, x));
      input.joyY = Math.max(-1, Math.min(1, y));
    },
    update(dt, camera, controls) {
      // Update ejected NPC driver running away after GTA-style carjack
      if (ejectedState.timer > 0) {
        ejectedState.timer = Math.max(0, ejectedState.timer - dt);
        ejectedState.x += ejectedState.vx * dt;
        ejectedState.z += ejectedState.vz * dt;
        ejectedState.phase += dt * 13;
        const ey = Math.max(0.3, getTerrainHeight(ejectedState.x, ejectedState.z));
        ejectedGroup.position.set(ejectedState.x, ey, ejectedState.z);
        ejectedGroup.rotation.set(0, ejectedState.yaw, 0);
        ejectedGroup.visible = ejectedState.timer > 0;
      }

      if (!state.active) return null;

      const isPerson = state.vehicle === 'person';
      if (state.hitCooldown > 0) state.hitCooldown = Math.max(0, state.hitCooldown - dt);

      const maxSpeed = isPerson ? (input.sprint ? 18 : 10) : state.vehicle === 'bike' ? 32 : 26;
      const accel = isPerson ? 36 : state.vehicle === 'bike' ? 28 : 22;

      let nx = state.pos.x;
      let nz = state.pos.z;
      let steerDir = 0;

      if (isPerson && state.hitTimer > 0) {
        // Flying/fallen knockback state after getting hit by a car
        state.hitTimer = Math.max(0, state.hitTimer - dt);
        nx += state.knockVx * dt;
        nz += state.knockVz * dt;
        state.knockVx *= Math.exp(-3.2 * dt);
        state.knockVz *= Math.exp(-3.2 * dt);
        state.speed = 0;
      } else if (isPerson && state.darshanPhase !== 'none') {
        if (state.darshanPhase === 'walking') {
          const tx = 158.8;
          const tz = 25.76;
          const dx = tx - state.pos.x;
          const dz = tz - state.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            state.darshanPhase = 'praying';
            state.speed = 0;
            state.yaw = Math.PI / 2;
            if (state.onDarshanArrive) {
              state.onDarshanArrive();
              state.onDarshanArrive = null;
            }
          } else {
            state.yaw = Math.atan2(dx, dz);
            state.speed = 5.5;
            nx += (dx / dist) * state.speed * dt;
            nz += (dz / dist) * state.speed * dt;
          }
        } else if (state.darshanPhase === 'exiting') {
          const tx = 147.2;
          const tz = 25.76;
          const dx = tx - state.pos.x;
          const dz = tz - state.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.5) {
            state.darshanPhase = 'none';
            state.speed = 0;
            if (state.onDarshanArrive) {
              state.onDarshanArrive();
              state.onDarshanArrive = null;
            }
          } else {
            state.yaw = Math.atan2(dx, dz);
            state.speed = 5.8;
            nx += (dx / dist) * state.speed * dt;
            nz += (dz / dist) * state.speed * dt;
          }
        } else if (state.darshanPhase === 'praying') {
          state.speed = 0;
          state.yaw = Math.PI / 2;
        }
      } else if (isPerson) {
        // Camera-relative Walk movement: wherever the camera faces, pushing forward walks there!
        const fwdInput = Math.max(-1, Math.min(1, (input.forward ? 1 : 0) - (input.backward ? 1 : 0) + input.joyY));
        const strafeInput = Math.max(-1, Math.min(1, (input.right ? 1 : 0) - (input.left ? 1 : 0) + input.joyX));
        const mag = Math.min(1, Math.hypot(fwdInput, strafeInput));

        if (mag > 0.08) {
          let camYaw = state.yaw;
          if (!state.firstPerson && camera) {
            camera.getWorldDirection(_camDir);
            if (Math.hypot(_camDir.x, _camDir.z) > 0.01) {
              camYaw = Math.atan2(_camDir.x, _camDir.z);
            } else if (controls) {
              const cfx = controls.target.x - camera.position.x;
              const cfz = controls.target.z - camera.position.z;
              if (Math.hypot(cfx, cfz) > 0.01) camYaw = Math.atan2(cfx, cfz);
            }
          }
          const moveX = Math.sin(camYaw) * fwdInput - Math.cos(camYaw) * strafeInput;
          const moveZ = Math.cos(camYaw) * fwdInput + Math.sin(camYaw) * strafeInput;
          if (!state.firstPerson) {
            const targetYaw = Math.atan2(moveX, moveZ);
            const diff = Math.atan2(Math.sin(targetYaw - state.yaw), Math.cos(targetYaw - state.yaw));
            state.yaw += diff * Math.min(1, dt * 12);
          }
          const targetSpd = maxSpeed * mag;
          state.speed = state.speed < targetSpd ? Math.min(targetSpd, state.speed + accel * dt) : targetSpd;
          const moveLen = Math.hypot(moveX, moveZ) || 1;
          nx += (moveX / moveLen) * state.speed * dt;
          nz += (moveZ / moveLen) * state.speed * dt;
        } else {
          state.speed *= Math.exp(-10 * dt);
        }
      } else {
        const fwdInput = Math.max(-1, Math.min(1, (input.forward ? 1 : 0) - (input.backward ? 1 : 0) + input.joyY));
        if (fwdInput > 0.08) {
          const targetSpd = maxSpeed * fwdInput;
          state.speed = state.speed < targetSpd ? Math.min(targetSpd, state.speed + accel * dt) : targetSpd;
        } else if (fwdInput < -0.08) {
          const revMax = 10 * Math.abs(fwdInput);
          state.speed = Math.max(-revMax, state.speed - accel * 1.1 * dt);
        } else {
          state.speed *= Math.exp(-3.2 * dt);
        }

        steerDir = Math.max(-1, Math.min(1, (input.left ? 1 : 0) - (input.right ? 1 : 0) - input.joyX));
        if (Math.abs(state.speed) > 0.3) {
          const turnRate = (state.vehicle === 'bike' ? 2.4 : 1.9) * Math.sign(state.speed);
          state.yaw += steerDir * turnRate * dt;
        }

        nx += Math.sin(state.yaw) * state.speed * dt;
        nz += Math.cos(state.yaw) * state.speed * dt;
      }

      // Gate stepping stones: only allow entering Nishkalank causeway while Darshan is active!
      const clampedZ = Math.max(-230, Math.min(265, nz));
      const onNishkalankCauseway = isPerson && state.darshanPhase !== 'none' && clampedZ >= 21 && clampedZ <= 30;
      const maxX = onNishkalankCauseway ? 166.5 : getCoastX(clampedZ) - 1.5;
      let clampedX = Math.max(-205, Math.min(maxX, nx));
      let resolvedZ = clampedZ;

      // River current push when wading in river water (not on a road/bridge)
      const preRoadOff = getRoadSurfaceOffset(clampedX, resolvedZ);
      const riverFlow = getRiverFlowAt(clampedX, resolvedZ);
      if (isPerson && preRoadOff === 0 && riverFlow.dist < 1.85) {
        clampedX += riverFlow.dirX * 3.8 * dt;
        resolvedZ += riverFlow.dirZ * 3.8 * dt;
      }

      // Solid obstacle collision push-out (houses, buildings, trees, landmarks, traffic cars)
      const playerRadius = isPerson ? 0.35 : state.vehicle === 'bike' ? 0.45 : 0.72;
      let collided = false;
      const resolveAgainst = (list, isTraffic = false) => {
        for (let i = 0; i < list.length; i++) {
          const ob = list[i];
          const dx = clampedX - ob.x;
          const dz = resolvedZ - ob.z;
          const minDist = ob.r + playerRadius;
          const d2 = dx * dx + dz * dz;
          if (d2 < minDist * minDist) {
            const d = Math.sqrt(d2) || 0.001;
            const nxDir = dx / d;
            const nzDir = dz / d;
            const push = minDist - d;
            clampedX += nxDir * push;
            resolvedZ += nzDir * push;
            collided = true;

            // Launch player away in an arc when hit by a moving traffic car!
            if (isTraffic && isPerson && state.hitTimer <= 0 && state.hitCooldown <= 0) {
              state.hitTimer = 1.65;
              state.hitCooldown = 2.4;
              state.knockVx = nxDir * 11.5;
              state.knockVz = nzDir * 11.5;
              state.jumpVy = 7.8;
              state.jumpY = Math.max(0.05, state.jumpY);
              walkAudio.playCrash(1.0);
              walkAudio.playOuch();
            }
          }
        }
      };
      for (let pass = 0; pass < 2; pass++) {
        resolveAgainst(staticObstacles);
        resolveAgainst(dynamicObstacles);
        resolveAgainst(animalObstacles);
        resolveAgainst(trafficObstacles, true);
      }
      if (isPerson && parked.active) {
        const dx = clampedX - parked.x;
        const dz = resolvedZ - parked.z;
        const minD = (parked.type === 'bike' ? 0.5 : 0.85) + playerRadius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.001;
          clampedX += (dx / d) * (minD - d);
          resolvedZ += (dz / d) * (minD - d);
        }
      }
      if (!isPerson && peopleHitHandler && Math.abs(state.speed) > 1.2) {
        const vx = Math.sin(state.yaw) * state.speed;
        const vz = Math.cos(state.yaw) * state.speed;
        if (peopleHitHandler(clampedX, resolvedZ, vx, vz, state.speed, playerRadius)) {
          walkAudio.playCrash(Math.min(1.0, Math.abs(state.speed) / 10));
        }
      }
      if (collided) {
        if (Math.abs(state.speed) > 2.4) {
          walkAudio.playCrash(Math.min(1.0, Math.abs(state.speed) / 14));
        }
        state.speed *= 0.85;
      }

      // Subtle passing-car sound when a highway vehicle drives close by
      let nearestTrafficDist = Infinity;
      let nearestTrafficType = null;
      for (let i = 0; i < trafficObstacles.length; i++) {
        const ob = trafficObstacles[i];
        const d = Math.hypot(clampedX - ob.x, resolvedZ - ob.z);
        if (d < nearestTrafficDist) {
          nearestTrafficDist = d;
          nearestTrafficType = ob.vehicleType === 'bike' ? 'bike' : 'car';
        }
      }
      walkAudio.updateTraffic(nearestTrafficDist, isPerson);
      const alangDist = Math.hypot(clampedX - 121.24, resolvedZ - 103.6);
      walkAudio.setAlangDist(alangDist);

      const roadOff = getRoadSurfaceOffset(clampedX, resolvedZ);
      const postFlow = getRiverFlowAt(clampedX, resolvedZ);
      const lakeInfo = getLakeWaterAt(clampedX, resolvedZ);
      const inLake = roadOff === 0 && lakeInfo.inLake;
      const inWater = isPerson && roadOff === 0 && (postFlow.dist < 1.85 || inLake);
      const inVehicleRiver = !isPerson && roadOff === 0 && (postFlow.dist < 1.85 || inLake);
      const inVehicleSea = !isPerson && roadOff === 0 && clampedX > getCoastX(resolvedZ) - 2.2;
      let bridgeLift = 0;
      if (roadOff > 0 && postFlow.dist < 4.4) {
        const bt = Math.max(0, Math.min(1, (postFlow.dist - 1.2) / 3.2));
        bridgeLift = (1 - bt * bt * (3 - 2 * bt)) * 0.34;
      }
      const bankH = Math.max(0.3, getBankTerrainHeight(clampedX, resolvedZ));
      const shatrunjayaOff = getShatrunjayaSurfaceOffset(clampedX, resolvedZ);
      const onCausewayDeck = onNishkalankCauseway && clampedX > getCoastX(resolvedZ) - 2.0;
      const onAlangQuay = clampedX >= 110.8 && clampedX <= 120.6 && resolvedZ >= 87.6 && resolvedZ <= 119.6;
      const alangQuayTop = onAlangQuay ? Math.max(0.2, getTerrainHeight(117.24, 103.6)) + 0.52 : 0;
      const baseH = roadOff > 0
        ? bankH + roadOff + bridgeLift
        : onCausewayDeck
          ? 0.42
          : inWater
            ? inLake
              ? lakeInfo.waterY - 0.14
              : Math.max(0.15, bankH - 0.68)
            : inVehicleSea
              ? Math.max(0.05, bankH - 0.82)
              : inVehicleRiver
                ? inLake
                  ? lakeInfo.waterY - 0.24
                  : Math.max(0.15, bankH - 0.48)
                : Math.max(0.3, getTerrainHeight(clampedX, resolvedZ)) + shatrunjayaOff;
      const groundY = Math.max(baseH, alangQuayTop);

      // Slow down in rivers (still crosses cleanly); full stop & sink only in deep sea
      if (inVehicleRiver) {
        state.speed = Math.max(-6, Math.min(10, state.speed));
      } else if (inVehicleSea && state.speed > 0) {
        state.speed = 0;
      }

      if (isPerson) {
        state.jumpVy -= 24 * dt;
        state.jumpY += state.jumpVy * dt;
        if (state.jumpY <= 0) {
          state.jumpY = 0;
          state.jumpVy = 0;
        }
      } else {
        state.jumpY = 0;
        state.jumpVy = 0;
      }

      const prevX = state.pos.x;
      const prevSmoothY = state.smoothY;
      const prevZ = state.pos.z;
      const ny = groundY + state.jumpY;
      state.pos.set(clampedX, ny, resolvedZ);
      state.smoothY += (groundY - state.smoothY) * (1 - Math.exp(-dt * 6));
      const dX = clampedX - prevX;
      const dY = state.smoothY - prevSmoothY;
      const dZ = resolvedZ - prevZ;
      contactShadow.position.y = -state.jumpY + 0.04;
      contactShadow.scale.setScalar(Math.max(0.55, 1 - state.jumpY * 0.15));
      root.position.copy(state.pos);
      root.rotation.set(
        inVehicleSea ? 0.14 : 0,
        state.yaw,
        inVehicleSea ? 0.1 : state.vehicle === 'bike' ? steerDir * -0.22 * Math.min(1, Math.abs(state.speed) / 15) : 0
      );

      // Animate Supercar rear nitro flame + exhaust gas puffs when driving
      if (state.vehicle === 'car') {
        const spdAbs = Math.abs(state.speed);
        const boosting = input.forward && state.speed > 2.5;
        const nowSec = performance.now() * 0.001;
        flameMat.color.set(state.speed > 16 ? '#38bdf8' : '#fb923c');
        for (const fl of nitroFlames) {
          fl.visible = boosting;
          if (boosting) {
            const flick = 0.7 + Math.sin(nowSec * 45 + fl.position.x * 10) * 0.35;
            fl.scale.set(1, flick * Math.min(1.8, 0.7 + spdAbs / 18), 1);
            fl.position.z = -1.55 - fl.scale.y * 0.22;
          }
        }
        for (const ep of exhaustPuffs) {
          const showPuff = spdAbs > 1.2;
          ep.mesh.visible = showPuff;
          if (showPuff) {
            const pt = (nowSec * (1.2 + spdAbs * 0.08) + ep.offset) % 1;
            ep.mesh.position.set(
              ep.side + Math.sin(pt * 8 + ep.offset * 6) * 0.08,
              0.24 + pt * 0.28,
              -1.52 - pt * (1.1 + spdAbs * 0.06)
            );
            ep.mesh.scale.setScalar(0.6 + pt * 1.45);
            ep.mat.opacity = (1 - pt) * 0.42;
          }
        }
      }

      // Animate walking limbs, swimming-in-current action, OR fall-and-stand-up pose
      if (isPerson) {
        if (state.hitTimer > 0) {
          // 1.65s -> 0.55s: fallen flat on ground; 0.55s -> 0: smoothly stand back up
          const standRatio = state.hitTimer > 0.55 ? 1 : state.hitTimer / 0.55;
          personGroup.rotation.x = -Math.PI * 0.48 * standRatio;
          personGroup.position.y = 0.14 * standRatio;
          leftLegPivot.rotation.x = 0.25 * standRatio;
          rightLegPivot.rotation.x = -0.2 * standRatio;
          leftArmPivot.rotation.x = -0.9 * standRatio;
          rightArmPivot.rotation.x = -0.7 * standRatio;
          leftArmPivot.rotation.z = -0.08;
          rightArmPivot.rotation.z = 0.08;
        } else if (inWater) {
          // ~70-degree horizontal swimming/swept-in-current pose!
          const prevSplash = Math.floor(state.walkPhase / Math.PI);
          state.walkPhase += dt * 11.5;
          if (Math.floor(state.walkPhase / Math.PI) !== prevSplash) {
            walkAudio.playStep(true, false);
          }
          personGroup.rotation.x = 1.22 + Math.sin(state.walkPhase * 0.65) * 0.08;
          personGroup.position.y = 0.42 + Math.sin(state.walkPhase) * 0.05;
          leftLegPivot.rotation.x = Math.sin(state.walkPhase) * 0.65;
          rightLegPivot.rotation.x = -Math.sin(state.walkPhase) * 0.65;
          leftArmPivot.rotation.x = -1.45 + Math.sin(state.walkPhase) * 0.85;
          rightArmPivot.rotation.x = -1.45 - Math.sin(state.walkPhase) * 0.85;
          leftArmPivot.rotation.z = -0.32;
          rightArmPivot.rotation.z = 0.32;
        } else if (state.darshanPhase === 'praying') {
          // Seated / kneeling Namaste prayer pose ("besine darshan")
          personGroup.rotation.x = 0.14;
          personGroup.position.y = -0.32;
          leftLegPivot.rotation.x = -1.35;
          rightLegPivot.rotation.x = -1.35;
          leftArmPivot.rotation.x = -1.15;
          rightArmPivot.rotation.x = -1.15;
          leftArmPivot.rotation.z = 0.36;
          rightArmPivot.rotation.z = -0.36;
          pTorso.rotation.y = 0;
        } else {
          personGroup.rotation.x = 0.07 * Math.min(1, Math.abs(state.speed) / 8);
          const moveRatio = Math.min(1, Math.abs(state.speed) / 8);
          const prevStepIdx = Math.floor(state.walkPhase / Math.PI);
          state.walkPhase += dt * (4 + Math.abs(state.speed) * 0.9);
          const nextStepIdx = Math.floor(state.walkPhase / Math.PI);
          if (nextStepIdx !== prevStepIdx && moveRatio > 0.18 && state.jumpY <= 0.02) {
            walkAudio.playStep(false, input.sprint);
          }
          const swing = Math.sin(state.walkPhase) * 0.72 * moveRatio;
          const weightShift = Math.sin(state.walkPhase) * 0.028 * moveRatio;
          const torsoRoll = Math.cos(state.walkPhase) * 0.042 * moveRatio;
          leftLegPivot.rotation.x = swing;
          rightLegPivot.rotation.x = -swing;
          // Natural opposite-phase arm swing with subtle outward shoulder arc
          leftArmPivot.rotation.x = -swing * 0.92;
          rightArmPivot.rotation.x = swing * 0.92;
          leftArmPivot.rotation.z = -0.09 - Math.max(0, -Math.sin(state.walkPhase)) * 0.04 * moveRatio;
          rightArmPivot.rotation.z = 0.09 + Math.max(0, Math.sin(state.walkPhase)) * 0.04 * moveRatio;
          // Walking weight transfer (lateral hip/torso sway, pelvic roll, counter-twist, double-freq bounce)
          pTorso.position.x = weightShift;
          pPelvis.position.x = weightShift * 1.15;
          pTorso.rotation.y = -Math.sin(state.walkPhase) * 0.085 * moveRatio;
          pTorso.rotation.z = torsoRoll;
          pPelvis.rotation.z = -torsoRoll * 0.85;
          personGroup.position.y = Math.abs(Math.sin(state.walkPhase)) * 0.055 * moveRatio;
        }
      }

      // Camera handling:
      // - Seated Darshan: directly behind seated character facing the 5 Shivlings
      // - Walk, Car & Bike (3rd-person): free 360° OrbitControls look around player/vehicle!
      // - 1st-person Walk: eye-level camera
      if (camera && controls) {
        if (isPerson && state.darshanPhase === 'praying') {
          const desiredCam = new THREE.Vector3(154.6, 2.55, 25.76);
          const lookAt = new THREE.Vector3(162.2, 0.95, 25.76);
          const alpha = 1 - Math.exp(-dt * 4.5);
          state.camPos.lerp(desiredCam, alpha);
          state.camTarget.lerp(lookAt, alpha);
          camera.position.copy(state.camPos);
          controls.target.copy(state.camTarget);
          camera.lookAt(state.camTarget);
        } else if (isPerson && !state.firstPerson && state.darshanPhase === 'none') {
          if (!state.camInit) {
            const dist = 8.2;
            const height = 4.2;
            controls.target.set(state.pos.x, state.smoothY + 0.95, state.pos.z);
            camera.position.set(
              state.pos.x - Math.sin(state.yaw) * dist,
              state.smoothY + height,
              state.pos.z - Math.cos(state.yaw) * dist
            );
            state.camInit = true;
          } else {
            camera.position.x += dX;
            camera.position.y += dY;
            camera.position.z += dZ;
            controls.target.set(state.pos.x, state.smoothY + 0.85, state.pos.z);
          }
          state.camPos.copy(camera.position);
          state.camTarget.copy(controls.target);
        } else if (isPerson && state.firstPerson) {
          const eyePos = new THREE.Vector3(state.pos.x, state.pos.y + 0.98, state.pos.z);
          const lookTarget = new THREE.Vector3(
            eyePos.x + Math.sin(state.yaw) * 10,
            eyePos.y - 0.2,
            eyePos.z + Math.cos(state.yaw) * 10
          );
          if (!state.camInit) {
            state.camPos.copy(eyePos);
            state.camTarget.copy(lookTarget);
            state.camInit = true;
          } else {
            const alpha = 1 - Math.exp(-dt * 14);
            state.camPos.lerp(eyePos, alpha);
            state.camTarget.lerp(lookTarget, alpha);
          }
          camera.position.copy(state.camPos);
          controls.target.copy(state.camTarget);
          camera.lookAt(state.camTarget);
        } else {
          // Close MR-Racer style low chase camera behind Car / Bike
          const dist = isPerson ? 3.5 : state.vehicle === 'bike' ? 3.2 : 3.85;
          const height = isPerson ? 1.8 : state.vehicle === 'bike' ? 1.35 : 1.55;
          const ahead = isPerson ? 1.4 : 4.4;
          const desiredCam = new THREE.Vector3(
            state.pos.x - Math.sin(state.yaw) * dist,
            state.smoothY + height,
            state.pos.z - Math.cos(state.yaw) * dist
          );
          const lookAhead = new THREE.Vector3(
            state.pos.x + Math.sin(state.yaw) * ahead,
            state.smoothY + (isPerson ? 0.85 : 0.72),
            state.pos.z + Math.cos(state.yaw) * ahead
          );
          if (!state.camInit) {
            state.camPos.copy(desiredCam);
            state.camTarget.copy(lookAhead);
            state.camInit = true;
          } else {
            const alpha = 1 - Math.exp(-dt * 8.5);
            state.camPos.lerp(desiredCam, alpha);
            state.camTarget.lerp(lookAhead, alpha);
          }
          camera.position.copy(state.camPos);
          controls.target.copy(state.camTarget);
          camera.lookAt(state.camTarget);
        }
      }

      const nearParkedDist = isPerson && parked.active ? Math.hypot(clampedX - parked.x, resolvedZ - parked.z) : Infinity;
      return {
        kmh: Math.round(Math.abs(state.speed) * (isPerson ? 1.2 : 3.5)),
        outsideDistrict: !isInsideBhavnagarDistrict(clampedX, resolvedZ) && !onCausewayDeck,
        nearNishkalank: Math.hypot(clampedX - 162.54, resolvedZ - 25.76) < 22,
        nearAlang: alangDist < 30,
        nearTrafficCar: isPerson && nearestTrafficDist < 4.8,
        nearTrafficType: isPerson && nearestTrafficDist < 4.8 ? nearestTrafficType : null,
        nearParkedVehicle: nearParkedDist < 4.5 ? parked.type : null,
        freeOrbitWalk: isPerson && !state.firstPerson && state.darshanPhase === 'none',
        vehicleSubmerged: inVehicleSea,
      };
    },
  };
}
