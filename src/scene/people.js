import * as THREE from 'three';
import { getCoastX, getTerrainHeight } from './terrain.js';

/**
 * Populates towns, beaches, temples, and ports across Bhavnagar district
 * with lightweight animated 3D people using InstancedMesh (5 draw calls total).
 */
export function createPeople(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const hubs = [
    { x: 102.9, z: -46.34, r: 14, count: 18 },   // Bhavnagar City & Takhteshwar
    { x: -36.12, z: 57.12, r: 12, count: 8 },    // Shatrunjaya Hill pilgrims
    { x: -25.2, z: 44.8, r: 10, count: 8 },      // Palitana town
    { x: -63.84, z: 238.84, r: 13, count: 14 },  // Mahuva City
    { x: -56.0, z: 249.0, r: 8, count: 8 },      // Mahuva Bhavani Beach
    { x: 51.1, z: 128.94, r: 10, count: 8 },     // Talaja
    { x: 21.7, z: -26.6, r: 10, count: 8 },      // Sihor
    { x: 156.0, z: -12.74, r: 8, count: 6 },     // Ghogha Port
    { x: 146.0, z: 25.0, r: 6, count: 6 },       // Koliyak / Nishkalank shore
    { x: -5.6, z: -120.4, r: 9, count: 6 },      // Vallabhipur
    { x: -67.2, z: -64.4, r: 9, count: 6 },      // Umrala
    { x: -140.42, z: 48.58, r: 9, count: 6 },    // Gariadhar
    { x: -114.94, z: 120.54, r: 9, count: 6 },   // Jesar
  ];

  let seed = 7717;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const people = [];
  const shirtPalette = [
    '#ef4444', '#f97316', '#facc15', '#22c55e',
    '#06b6d4', '#3b82f6', '#ec4899', '#f8fafc', '#a855f7',
  ];
  const pantPalette = ['#1e293b', '#334155', '#475569', '#3f2e21', '#0f172a'];
  const skinPalette = ['#c68642', '#d2996c', '#8d5524', '#e0ac69'];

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
        rx: 1.4 + rnd() * 2.8,
        rz: 1.4 + rnd() * 2.8,
        speed: 0.45 + rnd() * 0.55,
        phase: rnd() * Math.PI * 2,
        scale: 0.85 + rnd() * 0.24,
        shirt: shirtPalette[(rnd() * shirtPalette.length) | 0],
        pant: pantPalette[(rnd() * pantPalette.length) | 0],
        skin: skinPalette[(rnd() * skinPalette.length) | 0],
      });
    }
  }

  const count = people.length;
  const torsoGeo = new THREE.BoxGeometry(0.32, 0.44, 0.2);
  const headGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const legGeo = new THREE.BoxGeometry(0.12, 0.44, 0.14);

  const torsos = new THREE.InstancedMesh(
    torsoGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78 }),
    count
  );
  const heads = new THREE.InstancedMesh(
    headGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 }),
    count
  );
  const leftLegs = new THREE.InstancedMesh(
    legGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }),
    count
  );
  const rightLegs = new THREE.InstancedMesh(
    legGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }),
    count
  );

  torsos.castShadow = true;

  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    torsos.setColorAt(i, col.set(people[i].shirt));
    heads.setColorAt(i, col.set(people[i].skin));
    leftLegs.setColorAt(i, col.set(people[i].pant));
    rightLegs.setColorAt(i, col.set(people[i].pant));
  }

  group.add(torsos, heads, leftLegs, rightLegs);

  const dummy = new THREE.Object3D();

  return {
    update(time) {
      for (let i = 0; i < count; i++) {
        const p = people[i];
        const t = time * p.speed + p.phase;
        const px = p.baseX + Math.sin(t) * p.rx;
        const pz = p.baseZ + Math.cos(t * 0.85) * p.rz;
        const dx = Math.cos(t) * p.rx * p.speed;
        const dz = -Math.sin(t * 0.85) * p.rz * p.speed * 0.85;
        const yaw = Math.atan2(dx, dz);
        const py = Math.max(0.25, getTerrainHeight(px, pz));
        const stride = Math.sin(t * 9.0) * 0.42;
        const bob = Math.abs(Math.sin(t * 9.0)) * 0.05;
        const sc = p.scale;

        // Torso
        dummy.position.set(px, py + (0.64 + bob) * sc, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        torsos.setMatrixAt(i, dummy.matrix);

        // Head
        dummy.position.set(px, py + (1.02 + bob) * sc, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);

        // Left & Right Legs with walking stride
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const sideX = cosY * 0.085 * sc;
        const sideZ = -sinY * 0.085 * sc;

        dummy.position.set(px + sideX, py + 0.22 * sc, pz + sideZ);
        dummy.rotation.set(stride, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leftLegs.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px - sideX, py + 0.22 * sc, pz - sideZ);
        dummy.rotation.set(-stride, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        rightLegs.setMatrixAt(i, dummy.matrix);
      }

      torsos.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
      leftLegs.instanceMatrix.needsUpdate = true;
      rightLegs.instanceMatrix.needsUpdate = true;
    },
  };
}
