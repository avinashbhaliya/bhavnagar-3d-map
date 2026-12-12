import * as THREE from 'three';
import { getCoastX, getTerrainHeight } from './terrain.js';

/**
 * Lightweight 3D Arcade Drive Mode (Car or Bike) across Bhavnagar District.
 * Zero heavy physics engine — smooth terrain-following driving + follow camera.
 */
export function createDriveVehicle(scene) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // 1. Sleek Lamborghini-Style Wedge Supercar Model
  const carGroup = new THREE.Group();
  const lamboMat = new THREE.MeshStandardMaterial({ color: '#ff5500', roughness: 0.22, metalness: 0.45 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: '#0284c7',
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.8,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.75 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.8 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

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

  // Rear carbon-fiber GT wing spoiler
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 0.32), carbonMat);
  wing.position.set(0, 0.86, -1.24);
  carGroup.add(wing);
  for (const sx of [-0.42, 0.42]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.14), carbonMat);
    strut.position.set(sx, 0.72, -1.22);
    carGroup.add(strut);
  }

  // Front carbon splitter & rear diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.3), carbonMat);
  splitter.position.set(0, 0.16, 1.32);
  carGroup.add(splitter);

  // Wide sport wheels + gold alloy rims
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

  // Angular Y-style LED headlights & red taillights
  for (const hx of [-0.44, 0.44]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.08), headMat);
    hl.position.set(hx, 0.36, 1.38);
    carGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.08), tailMat);
    tl.position.set(hx, 0.46, -1.36);
    carGroup.add(tl);
  }
  root.add(carGroup);

  // 2. Sleek Superbike (Ducati / Ninja style) + Tucked Rider Model
  const bikeGroup = new THREE.Group();
  const bikeRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.22, metalness: 0.45 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.45, metalness: 0.5 });
  const rimGoldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.8 });
  const riderSuitMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 });

  // Wide racing tires + gold alloy rims
  for (const wz of [0.82, -0.78]) {
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), wheelMat);
    bw.rotation.z = Math.PI / 2;
    bw.position.set(0, 0.28, wz);
    bikeGroup.add(bw);

    const bRim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 10), rimGoldMat);
    bRim.rotation.z = Math.PI / 2;
    bRim.position.set(0, 0.28, wz);
    bikeGroup.add(bRim);
  }

  // Front angled fork + swingarm
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), rimGoldMat);
  fork.position.set(0, 0.56, 0.65);
  fork.rotation.x = -0.42;
  bikeGroup.add(fork);

  // Lower engine belly pan + sculpted aerodynamic fairing
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.9), frameMat);
  engine.position.set(0, 0.42, 0.02);
  bikeGroup.add(engine);

  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.35), bikeRedMat);
  fairing.position.set(0, 0.66, 0.16);
  fairing.castShadow = true;
  bikeGroup.add(fairing);

  // Aggressive nose cowl + smoked racing windscreen + dual LED headlights
  const noseCowl = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 4), bikeRedMat);
  noseCowl.rotation.x = Math.PI / 2.2;
  noseCowl.rotation.y = Math.PI / 4;
  noseCowl.position.set(0, 0.72, 0.88);
  bikeGroup.add(noseCowl);

  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), glassMat);
  windscreen.position.set(0, 0.94, 0.64);
  windscreen.rotation.x = -0.6;
  bikeGroup.add(windscreen);

  for (const hx of [-0.1, 0.1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.06), headMat);
    hl.position.set(hx, 0.72, 1.02);
    bikeGroup.add(hl);
  }

  // Sharp upswept tail section + twin silver exhausts
  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.65), bikeRedMat);
  tailCowl.position.set(0, 0.82, -0.62);
  tailCowl.rotation.x = 0.28;
  bikeGroup.add(tailCowl);

  for (const ex of [-0.14, 0.14]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.55, 8), rimGoldMat);
    pipe.rotation.x = Math.PI / 2.3;
    pipe.position.set(ex, 0.52, -0.78);
    bikeGroup.add(pipe);
  }

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.07), frameMat);
  handleBar.position.set(0, 0.88, 0.45);
  bikeGroup.add(handleBar);

  // Sporty tucked-in rider + racing helmet with visor
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.28), riderSuitMat);
  torso.position.set(0, 1.04, -0.05);
  torso.rotation.x = 0.58;
  bikeGroup.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), helmetMat);
  helmet.position.set(0, 1.3, 0.18);
  bikeGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), glassMat);
  visor.position.set(0, 1.29, 0.31);
  bikeGroup.add(visor);

  bikeGroup.visible = false;
  root.add(bikeGroup);

  // 3. Articulated 3D Person Explorer Avatar (for walking across Bhavnagar)
  const personGroup = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#d2996c', roughness: 0.7 });
  const packMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });

  const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirtMat);
  pTorso.position.set(0, 0.96, 0);
  pTorso.castShadow = true;
  personGroup.add(pTorso);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.16), packMat);
  backpack.position.set(0, 0.98, -0.18);
  backpack.castShadow = true;
  personGroup.add(backpack);

  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), skinMat);
  pHead.position.set(0, 1.44, 0);
  pHead.castShadow = true;
  personGroup.add(pHead);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 10), packMat);
  cap.position.set(0, 1.56, 0.01);
  personGroup.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.16), packMat);
  brim.position.set(0, 1.52, 0.16);
  personGroup.add(brim);

  const makeLimb = (w, h, d, mat, yOffset) => {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = yOffset;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  };

  const leftLegPivot = makeLimb(0.15, 0.56, 0.16, pantsMat, -0.28);
  leftLegPivot.position.set(-0.11, 0.68, 0);
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), shoeMat);
  lShoe.position.set(0, -0.58, 0.03);
  leftLegPivot.add(lShoe);
  personGroup.add(leftLegPivot);

  const rightLegPivot = makeLimb(0.15, 0.56, 0.16, pantsMat, -0.28);
  rightLegPivot.position.set(0.11, 0.68, 0);
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), shoeMat);
  rShoe.position.set(0, -0.58, 0.03);
  rightLegPivot.add(rShoe);
  personGroup.add(rightLegPivot);

  const leftArmPivot = makeLimb(0.12, 0.46, 0.12, shirtMat, -0.23);
  leftArmPivot.position.set(-0.28, 1.2, 0);
  personGroup.add(leftArmPivot);

  const rightArmPivot = makeLimb(0.12, 0.46, 0.12, shirtMat, -0.23);
  rightArmPivot.position.set(0.28, 1.2, 0);
  personGroup.add(rightArmPivot);

  personGroup.visible = false;
  root.add(personGroup);

  // Input state
  const input = { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, joyX: 0, joyY: 0 };
  const state = {
    active: false,
    vehicle: 'car', // 'car' | 'bike' | 'person'
    firstPerson: false,
    pos: new THREE.Vector3(102.9, 4, -46.34),
    yaw: Math.PI,
    speed: 0,
    jumpY: 0,
    jumpVy: 0,
    walkPhase: 0,
  };

  const syncVisibility = () => {
    carGroup.visible = state.vehicle === 'car';
    bikeGroup.visible = state.vehicle === 'bike';
    personGroup.visible = state.vehicle === 'person' && !state.firstPerson;
  };

  return {
    start(vehicle = 'car', startX = 125.5, startZ = -28, startYaw = 2.75) {
      state.active = true;
      state.vehicle = vehicle;
      state.pos.set(startX, Math.max(0.5, getTerrainHeight(startX, startZ)), startZ);
      state.yaw = startYaw;
      state.speed = 0;
      state.jumpY = 0;
      state.jumpVy = 0;
      syncVisibility();
      root.visible = true;
    },
    setVehicle(vehicle) {
      state.vehicle = vehicle;
      syncVisibility();
    },
    setFirstPerson(fp) {
      state.firstPerson = Boolean(fp);
      syncVisibility();
    },
    stop() {
      state.active = false;
      state.speed = 0;
      state.jumpY = 0;
      state.jumpVy = 0;
      root.visible = false;
    },
    isActive() {
      return state.active;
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
      if (!state.active) return null;

      const isPerson = state.vehicle === 'person';
      const maxSpeed = isPerson ? (input.sprint ? 18 : 10) : state.vehicle === 'bike' ? 32 : 26;
      const accel = isPerson ? 36 : state.vehicle === 'bike' ? 28 : 22;

      const fwdInput = Math.max(-1, Math.min(1, (input.forward ? 1 : 0) - (input.backward ? 1 : 0) + input.joyY));
      if (fwdInput > 0.08) {
        const targetSpd = maxSpeed * fwdInput;
        state.speed = state.speed < targetSpd ? Math.min(targetSpd, state.speed + accel * dt) : targetSpd;
      } else if (fwdInput < -0.08) {
        const revMax = (isPerson ? 6 : 10) * Math.abs(fwdInput);
        state.speed = Math.max(-revMax, state.speed - accel * 1.1 * dt);
      } else {
        state.speed *= Math.exp((isPerson ? -10 : -3.2) * dt);
      }

      const steerDir = Math.max(-1, Math.min(1, (input.left ? 1 : 0) - (input.right ? 1 : 0) - input.joyX));
      if (isPerson) {
        state.yaw += steerDir * 2.5 * dt;
      } else if (Math.abs(state.speed) > 0.3) {
        const turnRate = (state.vehicle === 'bike' ? 2.4 : 1.9) * Math.sign(state.speed);
        state.yaw += steerDir * turnRate * dt;
      }

      const nx = state.pos.x + Math.sin(state.yaw) * state.speed * dt;
      const nz = state.pos.z + Math.cos(state.yaw) * state.speed * dt;

      // Keep inside district bounds & out of deep water
      const clampedZ = Math.max(-230, Math.min(265, nz));
      const maxX = getCoastX(clampedZ) - 1.5;
      const clampedX = Math.max(-205, Math.min(maxX, nx));
      const groundY = Math.max(0.3, getTerrainHeight(clampedX, clampedZ));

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

      const ny = groundY + state.jumpY;
      state.pos.set(clampedX, ny, clampedZ);
      root.position.copy(state.pos);
      root.rotation.set(0, state.yaw, state.vehicle === 'bike' ? steerDir * -0.22 * Math.min(1, Math.abs(state.speed) / 15) : 0);

      // Animate walking limbs for person mode
      if (isPerson) {
        const moveRatio = Math.min(1, Math.abs(state.speed) / 8);
        state.walkPhase += dt * (4 + Math.abs(state.speed) * 0.85);
        const swing = Math.sin(state.walkPhase) * 0.65 * moveRatio;
        leftLegPivot.rotation.x = swing;
        rightLegPivot.rotation.x = -swing;
        leftArmPivot.rotation.x = -swing * 0.8;
        rightArmPivot.rotation.x = swing * 0.8;
        personGroup.position.y = Math.abs(Math.sin(state.walkPhase)) * 0.06 * moveRatio;
      }

      // Smooth chase camera (or 1st-person eye-level camera in Walk mode)
      if (camera && controls) {
        if (isPerson && state.firstPerson) {
          const eyePos = state.pos.clone().add(new THREE.Vector3(0, 1.75, 0));
          camera.position.lerp(eyePos, 1 - Math.exp(-dt * 14));
          const lookTarget = eyePos.clone().add(new THREE.Vector3(Math.sin(state.yaw) * 10, -0.35, Math.cos(state.yaw) * 10));
          controls.target.lerp(lookTarget, 1 - Math.exp(-dt * 14));
        } else {
          const dist = isPerson ? 8.5 : 14;
          const height = isPerson ? 4.4 : 7.5;
          const back = new THREE.Vector3(-Math.sin(state.yaw) * dist, height, -Math.cos(state.yaw) * dist);
          const desiredCam = state.pos.clone().add(back);
          camera.position.lerp(desiredCam, 1 - Math.exp(-dt * 5.5));
          const lookAhead = state.pos.clone().add(new THREE.Vector3(Math.sin(state.yaw) * (isPerson ? 2.5 : 4), 1.4, Math.cos(state.yaw) * (isPerson ? 2.5 : 4)));
          controls.target.lerp(lookAhead, 1 - Math.exp(-dt * 7));
        }
      }

      return {
        kmh: Math.round(Math.abs(state.speed) * (isPerson ? 1.2 : 3.5)),
      };
    },
  };
}
