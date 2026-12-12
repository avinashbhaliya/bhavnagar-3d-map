import * as THREE from 'three';
import { getCoastX, getTerrainHeight } from './terrain.js';
import { getRoadSurfaceOffset } from './placementCheck.js';

/**
 * Populates towns, beaches, temples, and ports across Bhavnagar district
 * with realistic low-poly human NPCs using InstancedMesh (8 draw calls total).
 */
export function createPeople(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const hubs = [
    { x: 121.0, z: -32.0, r: 9, count: 8 },    // Bhavnagar Coastal Road & Walk Spawn
    { x: 102.9, z: -46.34, r: 14, count: 18 },  // Bhavnagar City & Takhteshwar
    { x: -36.12, z: 57.12, r: 12, count: 8 },   // Shatrunjaya Hill pilgrims
    { x: -25.2, z: 44.8, r: 10, count: 8 },     // Palitana town
    { x: -63.84, z: 238.84, r: 13, count: 14 }, // Mahuva City
    { x: -56.0, z: 249.0, r: 8, count: 8 },     // Mahuva Bhavani Beach
    { x: 51.1, z: 128.94, r: 10, count: 8 },    // Talaja
    { x: 21.7, z: -26.6, r: 10, count: 8 },     // Sihor
    { x: 156.0, z: -12.74, r: 8, count: 6 },    // Ghogha Port
    { x: 146.0, z: 25.0, r: 6, count: 6 },      // Koliyak / Nishkalank shore
    { x: -5.6, z: -120.4, r: 9, count: 6 },     // Vallabhipur
    { x: -67.2, z: -64.4, r: 9, count: 6 },     // Umrala
    { x: -140.42, z: 48.58, r: 9, count: 6 },   // Gariadhar
    { x: -114.94, z: 120.54, r: 9, count: 6 },  // Jesar
  ];

  let seed = 7717;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const people = [];
  const shirtPalette = [
    '#5b6ee1', '#6d28d9', '#dc2626', '#ea580c',
    '#0d9488', '#2563eb', '#db2777', '#e2e8f0', '#ca8a04',
  ];
  const pantPalette = ['#0f172a', '#1e3a8a', '#1e293b', '#334155', '#3f2e21'];
  const skinPalette = ['#c68642', '#d2996c', '#8d5524', '#b87a4b'];
  const hairPalette = ['#0f172a', '#1c1917', '#292524'];

  for (const hub of hubs) {
    for (let i = 0; i < hub.count; i++) {
      const ang = rnd() * Math.PI * 2;
      const dist = 1.5 + Math.sqrt(rnd()) * hub.r;
      const bx = hub.x + Math.cos(ang) * dist;
      const bz = hub.z + Math.sin(ang) * dist;
      if (bx > getCoastX(bz) - 1.5) continue;
      if (getTerrainHeight(bx, bz) < 0.25) continue;

      people.push({
        baseX: bx,
        baseZ: bz,
        rx: 1.5 + rnd() * 2.8,
        rz: 1.5 + rnd() * 2.8,
        speed: 0.42 + rnd() * 0.5,
        phase: rnd() * Math.PI * 2,
        scale: (0.92 + rnd() * 0.18) * 0.56,
        shirt: shirtPalette[(rnd() * shirtPalette.length) | 0],
        pant: pantPalette[(rnd() * pantPalette.length) | 0],
        skin: skinPalette[(rnd() * skinPalette.length) | 0],
        hair: hairPalette[(rnd() * hairPalette.length) | 0],
      });
    }
  }

  const count = people.length;

  // Tapered human-proportioned shared geometries
  const torsoGeo = new THREE.CylinderGeometry(0.2, 0.15, 0.52, 8);
  torsoGeo.scale(1.15, 1, 0.68);

  const hipGeo = new THREE.CylinderGeometry(0.155, 0.16, 0.18, 8);
  hipGeo.scale(1.1, 1, 0.7);

  const headGeo = new THREE.SphereGeometry(0.13, 10, 8);
  headGeo.scale(0.88, 1.08, 0.94);

  const hairGeo = new THREE.SphereGeometry(0.138, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairGeo.scale(0.9, 1.04, 0.98);

  const legGeo = new THREE.CylinderGeometry(0.068, 0.042, 0.68, 7);
  const armGeo = new THREE.CylinderGeometry(0.052, 0.036, 0.54, 7);

  const torsos = new THREE.InstancedMesh(torsoGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 }), count);
  const hips = new THREE.InstancedMesh(hipGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }), count);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 }), count);
  const hairs = new THREE.InstancedMesh(hairGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), count);
  const leftLegs = new THREE.InstancedMesh(legGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), count);
  const rightLegs = new THREE.InstancedMesh(legGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), count);
  const leftArms = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68 }), count);
  const rightArms = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68 }), count);

  torsos.castShadow = true;

  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    torsos.setColorAt(i, col.set(people[i].shirt));
    hips.setColorAt(i, col.set(people[i].pant));
    heads.setColorAt(i, col.set(people[i].skin));
    hairs.setColorAt(i, col.set(people[i].hair));
    leftLegs.setColorAt(i, col.set(people[i].pant));
    rightLegs.setColorAt(i, col.set(people[i].pant));
    leftArms.setColorAt(i, col.set(people[i].skin));
    rightArms.setColorAt(i, col.set(people[i].skin));
  }

  group.add(torsos, hips, heads, hairs, leftLegs, rightLegs, leftArms, rightArms);

  const dummy = new THREE.Object3D();
  let obstacles = [];

  return {
    setObstacles(list) {
      obstacles = Array.isArray(list) ? list : [];
    },
    update(time) {
      for (let i = 0; i < count; i++) {
        const p = people[i];
        const t = time * p.speed + p.phase;
        let px = p.baseX + Math.sin(t) * p.rx;
        let pz = p.baseZ + Math.cos(t * 0.85) * p.rz;
        const dx = Math.cos(t) * p.rx * p.speed;
        const dz = -Math.sin(t * 0.85) * p.rz * p.speed * 0.85;
        const yaw = Math.atan2(dx, dz);

        // Push NPCs out of houses, trees & landmarks
        const npcR = 0.28;
        for (let k = 0; k < obstacles.length; k++) {
          const ob = obstacles[k];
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

        const py = Math.max(0.25, getTerrainHeight(px, pz)) + getRoadSurfaceOffset(px, pz);
        const stride = Math.sin(t * 8.5) * 0.42;
        const bob = Math.abs(Math.sin(t * 8.5)) * 0.04;
        const sc = p.scale;

        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);

        // Torso
        dummy.position.set(px, py + (1.06 + bob) * sc, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        torsos.setMatrixAt(i, dummy.matrix);

        // Hips / Shorts
        dummy.position.set(px, py + (0.76 + bob) * sc, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hips.setMatrixAt(i, dummy.matrix);

        // Head & Hair
        dummy.position.set(px, py + (1.51 + bob) * sc, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px, py + (1.53 + bob) * sc, pz);
        dummy.rotation.set(-0.18, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hairs.setMatrixAt(i, dummy.matrix);

        // Left & Right Legs
        const legX = cosY * 0.095 * sc;
        const legZ = -sinY * 0.095 * sc;

        dummy.position.set(px + legX, py + 0.36 * sc, pz + legZ);
        dummy.rotation.set(stride, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leftLegs.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px - legX, py + 0.36 * sc, pz - legZ);
        dummy.rotation.set(-stride, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        rightLegs.setMatrixAt(i, dummy.matrix);

        // Left & Right Arms (swing opposite to legs)
        const armX = cosY * 0.24 * sc;
        const armZ = -sinY * 0.24 * sc;

        dummy.position.set(px + armX, py + (1.02 + bob) * sc, pz + armZ);
        dummy.rotation.set(-stride * 0.85, yaw, 0.08);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leftArms.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px - armX, py + (1.02 + bob) * sc, pz - armZ);
        dummy.rotation.set(stride * 0.85, yaw, -0.08);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        rightArms.setMatrixAt(i, dummy.matrix);
      }

      torsos.instanceMatrix.needsUpdate = true;
      hips.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
      hairs.instanceMatrix.needsUpdate = true;
      leftLegs.instanceMatrix.needsUpdate = true;
      rightLegs.instanceMatrix.needsUpdate = true;
      leftArms.instanceMatrix.needsUpdate = true;
      rightArms.instanceMatrix.needsUpdate = true;
    },
  };
}
