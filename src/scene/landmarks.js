import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { PLACES } from '../data/bhavnagarData.js';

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

  const marbleMat = new THREE.MeshStandardMaterial({ color: '#f5efe4', roughness: 0.55 });
  const creamStoneMat = new THREE.MeshStandardMaterial({ color: '#e6d7bd', roughness: 0.75 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f7c843', metalness: 0.75, roughness: 0.25 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: '#ff7315', roughness: 0.6, side: THREE.DoubleSide });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#b5bac2', roughness: 0.85 });

  // ==========================================
  // 1. BHAVNAGAR CITY + TAKHTESHWAR TEMPLE
  // ==========================================
  {
    const cx = 73.5;
    const cz = -31.5;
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
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), saffronMat);
    flag.position.set(0.65, 10.6, 0);
    temple.add(flag);
    root.add(temple);

    // Nilambag Palace (heritage sandstone building west of Takhteshwar)
    const nx = 64;
    const nz = -27;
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

    // Urban City Blocks (InstancedMesh)
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    bGeo.translate(0, 0.5, 0);
    const bMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    const cityBlocks = new THREE.InstancedMesh(bGeo, bMat, 170);
    cityBlocks.castShadow = true;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const palette = ['#f0e6d2', '#e0d3bc', '#cfd9e2', '#e8c9a8', '#f5f1ea'];
    let count = 0;
    let s = 42;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

    for (let i = 0; i < 240 && count < 170; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 5.5 + Math.sqrt(rnd()) * 17;
      const bx = cx + Math.cos(ang) * rad;
      const bz = cz + Math.sin(ang) * rad;
      if (Math.hypot(bx - 57.75, bz + 42) < 8.5) continue; // avoid Bortalav lake
      if (Math.hypot(bx - nx, bz - nz) < 5) continue; // avoid Nilambag
      const by = getTerrainHeight(bx, bz);
      if (by < 0.8) continue;

      dummy.position.set(bx, by - 0.1, bz);
      dummy.rotation.set(0, (rnd() - 0.5) * 0.3, 0);
      dummy.scale.set(1.0 + rnd() * 1.3, 0.8 + rnd() * 2.4, 1.0 + rnd() * 1.3);
      dummy.updateMatrix();
      cityBlocks.setMatrixAt(count, dummy.matrix);
      cityBlocks.setColorAt(count, col.set(palette[(rnd() * palette.length) | 0]));
      count++;
    }
    cityBlocks.count = count;
    root.add(cityBlocks);
  }

  // ==========================================
  // 2. PALITANA · SHATRUNJAYA HILLS TEMPLES
  // ==========================================
  {
    const px = -56;
    const pz = 42;
    const py = getTerrainHeight(px, pz);
    const palGroup = new THREE.Group();
    palGroup.position.set(px, py - 0.5, pz);

    // Fortified hilltop terrace
    const fort = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.8, 1.8, 16), creamStoneMat);
    fort.position.y = 0.5;
    fort.castShadow = true;
    palGroup.add(fort);

    // Main central Adinath Temple
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 5.2), marbleMat);
    base.position.y = 2.5;
    palGroup.add(base);
    addShikhara(palGroup, 0, 3.7, 0, 2.0, 6.8, marbleMat, goldMat);

    // Cluster of surrounding Jain temples on the summit
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tx = Math.cos(a) * 5.6;
      const tz = Math.sin(a) * 5.6;
      const subBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 2.2), marbleMat);
      subBase.position.set(tx, 1.8, tz);
      palGroup.add(subBase);
      addShikhara(palGroup, tx, 2.5, tz, 0.9, 3.2 + (i % 2) * 0.7, marbleMat, goldMat);
    }

    // Sacred stairway leading down the eastern slope
    for (let s = 0; s < 10; s++) {
      const sx = px + 8 + s * 1.1;
      const sz = pz + s * 0.4;
      const sy = getTerrainHeight(sx, sz);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 2.2), creamStoneMat);
      step.position.set(sx, sy + 0.15, sz);
      root.add(step);
    }
    root.add(palGroup);
  }

  // ==========================================
  // 3. NISHKALANK MAHADEV (KOLIYAK SEA TEMPLE)
  // ==========================================
  {
    const nx = 136.5;
    const nz = 28;
    const nishGroup = new THREE.Group();
    nishGroup.position.set(nx, 0, nz);

    // Raised stone platform in the Gulf of Khambhat
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 1.2, 8), creamStoneMat);
    platform.position.y = 0.5;
    platform.castShadow = true;
    nishGroup.add(platform);

    // 5 Swayambhu Shivlings
    const lingMat = new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 0.45 });
    const offsets = [
      [0, 0],
      [-1.6, -1.2],
      [1.6, -1.2],
      [-1.6, 1.2],
      [1.6, 1.2],
    ];
    offsets.forEach(([ox, oz]) => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.35, 10), marbleMat);
      ped.position.set(ox, 1.25, oz);
      nishGroup.add(ped);
      const ling = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.35, 4, 8), lingMat);
      ling.position.set(ox, 1.55, oz);
      nishGroup.add(ling);
    });

    // Tall Flag Pole & Saffron Dhwaja
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.5, 8), goldMat);
    pole.position.set(0, 4.2, -2.5);
    nishGroup.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), saffronMat);
    flag.position.set(1.2, 6.8, -2.5);
    nishGroup.add(flag);

    // Stone causeway toward Koliyak shore
    for (let i = 1; i <= 5; i++) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.6), creamStoneMat);
      pillar.position.set(-i * 2.4, 0.25, 0);
      nishGroup.add(pillar);
    }

    root.add(nishGroup);
  }

  // ==========================================
  // 4. GHOGHA PORT & RO-RO FERRY
  // ==========================================
  {
    const gx = 119;
    const gz = -10.5;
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

    // Ro-Ro Ferry Vessel docked at jetty
    const ferry = new THREE.Group();
    ferry.position.set(7, 0.3, 4.2);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.6, 3.2), new THREE.MeshStandardMaterial({ color: '#1e3f73' }));
    hull.position.y = 0.6;
    ferry.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.5, 2.6), marbleMat);
    deck.position.set(-0.6, 2.0, 0);
    ferry.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 3.3), new THREE.MeshStandardMaterial({ color: '#e85d2a' }));
    stripe.position.y = 1.2;
    ferry.add(stripe);
    gGroup.add(ferry);

    // Lighthouse
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 6.0, 10), new THREE.MeshStandardMaterial({ color: '#d94832' }));
    lh.position.set(8.5, 3.2, -1.6);
    gGroup.add(lh);
    const lhTop = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), goldMat);
    lhTop.position.set(8.5, 6.4, -1.6);
    gGroup.add(lhTop);

    root.add(gGroup);
  }

  // ==========================================
  // 5. ALANG SHIP BREAKING YARD
  // ==========================================
  {
    const ax = 91;
    const az = 115.5;
    const aGroup = new THREE.Group();
    aGroup.position.set(ax, 0, az);

    const craneRed = new THREE.MeshStandardMaterial({ color: '#d64527', roughness: 0.6 });
    const craneBlue = new THREE.MeshStandardMaterial({ color: '#2b5ca8', roughness: 0.6 });
    const shipColors = ['#263e63', '#8c3329', '#38464f'];

    // 3 Beached Ocean Ships along the Alang coast
    for (let i = 0; i < 3; i++) {
      const ship = new THREE.Group();
      ship.position.set(2.5 + i * 0.8, 0.35, -7 + i * 7);
      ship.rotation.y = -0.35;

      const hull = new THREE.Mesh(new THREE.BoxGeometry(10, 2.0, 2.8), new THREE.MeshStandardMaterial({ color: shipColors[i] }));
      hull.position.y = 0.8;
      hull.castShadow = true;
      ship.add(hull);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), marbleMat);
      bridge.position.set(-3.2, 2.6, 0);
      ship.add(bridge);
      aGroup.add(ship);

      // Yard Crane beside each plot
      const crane = new THREE.Group();
      crane.position.set(-3.5, getTerrainHeight(ax - 3.5, az - 7 + i * 7), -7 + i * 7);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.5, 0.6), i === 1 ? craneBlue : craneRed);
      mast.position.y = 2.75;
      crane.add(mast);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.5, 0.5), i === 1 ? craneBlue : craneRed);
      boom.position.set(2.2, 5.5, 0);
      crane.add(boom);
      aGroup.add(crane);
    }

    root.add(aGroup);
  }

  // ==========================================
  // 6. VELAVADAR BLACKBUCK NATIONAL PARK
  // ==========================================
  {
    const vx = 49;
    const vz = -136.5;
    const vy = getTerrainHeight(vx, vz);
    const vGroup = new THREE.Group();
    vGroup.position.set(vx, vy, vz);

    // Wooden Watchtower
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7a5436', roughness: 0.9 });
    for (const [lx, lz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.5, 6), woodMat);
      leg.position.set(lx, 2.25, lz);
      vGroup.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 2.8), woodMat);
    deck.position.y = 4.4;
    vGroup.add(deck);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.3, 4), new THREE.MeshStandardMaterial({ color: '#b89456' }));
    roof.position.y = 6.0;
    roof.rotation.y = Math.PI / 4;
    vGroup.add(roof);

    // Stylized Blackbuck Herd
    const buckDark = new THREE.MeshStandardMaterial({ color: '#2b241d', roughness: 0.8 });
    const buckTan = new THREE.MeshStandardMaterial({ color: '#c48f5a', roughness: 0.8 });
    for (let i = 0; i < 9; i++) {
      const bx = (i % 3) * 3.5 - 3 + (i % 2) * 1.5;
      const bz = Math.floor(i / 3) * 3.8 + 4;
      const buck = new THREE.Group();
      buck.position.set(bx, 0, bz);
      buck.rotation.y = i * 1.1;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 1.0), i % 3 === 0 ? buckDark : buckTan);
      body.position.y = 0.65;
      buck.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.55, 6), i % 3 === 0 ? buckDark : buckTan);
      neck.position.set(0, 1.05, 0.38);
      neck.rotation.x = 0.3;
      buck.add(neck);
      vGroup.add(buck);
    }

    root.add(vGroup);
  }

  // ==========================================
  // 7. TALUKA TOWN CLUSTERS
  // ==========================================
  {
    const tGeo = new THREE.BoxGeometry(1, 1, 1);
    tGeo.translate(0, 0.5, 0);
    const tMat = new THREE.MeshStandardMaterial({ color: '#ede2ce', roughness: 0.9 });
    const talukas = PLACES.filter((p) => p.kind === 'taluka' && p.id !== 'taluka-bhavnagar');
    const townMesh = new THREE.InstancedMesh(tGeo, tMat, talukas.length * 14);
    const dummy = new THREE.Object3D();
    let idx = 0;

    talukas.forEach((t, ti) => {
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * Math.PI * 2 + ti;
        const r = 1.6 + (j % 3) * 1.6;
        const x = t.x + Math.cos(a) * r;
        const z = t.z + Math.sin(a) * r;
        const y = getTerrainHeight(x, z);
        if (y < 0.5) continue;
        dummy.position.set(x, y - 0.1, z);
        dummy.rotation.set(0, a, 0);
        dummy.scale.set(1.1 + (j % 2) * 0.4, 0.8 + (j % 3) * 0.6, 1.1 + (j % 2) * 0.4);
        dummy.updateMatrix();
        townMesh.setMatrixAt(idx++, dummy.matrix);
      }
    });
    townMesh.count = idx;
    root.add(townMesh);
  }

  return root;
}
