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

  // 1. Sleek 3D Car Model
  const carGroup = new THREE.Group();
  const carBodyMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.6 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 2.35), carBodyMat);
  chassis.position.y = 0.38;
  chassis.castShadow = true;
  carGroup.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 1.2), glassMat);
  cabin.position.set(0, 0.74, -0.1);
  carGroup.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.95), carBodyMat);
  roof.position.set(0, 0.94, -0.14);
  carGroup.add(roof);

  for (const [wx, wz] of [[-0.58, 0.72], [0.58, 0.72], [-0.58, -0.72], [0.58, -0.72]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.22, wz);
    carGroup.add(w);
  }
  for (const hx of [-0.36, 0.36]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), headMat);
    hl.position.set(hx, 0.42, 1.18);
    carGroup.add(hl);
  }
  root.add(carGroup);

  // 2. Sleek 3D Bike + Rider Model
  const bikeGroup = new THREE.Group();
  const bikeMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.45 });
  const riderMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.7 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 });

  for (const wz of [0.68, -0.68]) {
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 12), wheelMat);
    bw.rotation.z = Math.PI / 2;
    bw.position.set(0, 0.26, wz);
    bikeGroup.add(bw);
  }
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.15), bikeMat);
  tank.position.set(0, 0.56, 0.05);
  tank.castShadow = true;
  bikeGroup.add(tank);

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.08), wheelMat);
  handleBar.position.set(0, 0.85, 0.48);
  bikeGroup.add(handleBar);

  const bikeLight = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), headMat);
  bikeLight.position.set(0, 0.72, 0.74);
  bikeGroup.add(bikeLight);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 0.28), riderMat);
  torso.position.set(0, 0.96, -0.1);
  torso.rotation.x = 0.22;
  bikeGroup.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), helmetMat);
  helmet.position.set(0, 1.32, 0.0);
  bikeGroup.add(helmet);

  bikeGroup.visible = false;
  root.add(bikeGroup);

  // Input state
  const input = { forward: false, backward: false, left: false, right: false };
  const state = {
    active: false,
    vehicle: 'car', // 'car' | 'bike'
    pos: new THREE.Vector3(73.5, 4, -33.1),
    yaw: Math.PI,
    speed: 0,
  };

  return {
    start(vehicle = 'car', startX = 73.5, startZ = -33.1) {
      state.active = true;
      state.vehicle = vehicle;
      state.pos.set(startX, Math.max(0.5, getTerrainHeight(startX, startZ)), startZ);
      state.speed = 0;
      carGroup.visible = vehicle === 'car';
      bikeGroup.visible = vehicle === 'bike';
      root.visible = true;
    },
    setVehicle(vehicle) {
      state.vehicle = vehicle;
      carGroup.visible = vehicle === 'car';
      bikeGroup.visible = vehicle === 'bike';
    },
    stop() {
      state.active = false;
      state.speed = 0;
      root.visible = false;
    },
    isActive() {
      return state.active;
    },
    setInput(key, val) {
      if (key in input) input[key] = val;
    },
    update(dt, camera, controls) {
      if (!state.active) return null;

      const maxSpeed = state.vehicle === 'bike' ? 32 : 26;
      const accel = state.vehicle === 'bike' ? 28 : 22;

      if (input.forward) state.speed = Math.min(maxSpeed, state.speed + accel * dt);
      else if (input.backward) state.speed = Math.max(-10, state.speed - accel * 1.1 * dt);
      else state.speed *= Math.exp(-3.2 * dt);

      const steerDir = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      if (Math.abs(state.speed) > 0.3) {
        const turnRate = (state.vehicle === 'bike' ? 2.4 : 1.9) * Math.sign(state.speed);
        state.yaw += steerDir * turnRate * dt;
      }

      const nx = state.pos.x + Math.sin(state.yaw) * state.speed * dt;
      const nz = state.pos.z + Math.cos(state.yaw) * state.speed * dt;

      // Keep inside district bounds & out of deep water
      const clampedZ = Math.max(-165, Math.min(185, nz));
      const maxX = getCoastX(clampedZ) - 1.5;
      const clampedX = Math.max(-145, Math.min(maxX, nx));
      const ny = Math.max(0.3, getTerrainHeight(clampedX, clampedZ));

      state.pos.set(clampedX, ny, clampedZ);
      root.position.copy(state.pos);
      root.rotation.set(0, state.yaw, state.vehicle === 'bike' ? steerDir * -0.22 * Math.min(1, Math.abs(state.speed) / 15) : 0);

      // Smooth chase camera behind vehicle
      if (camera && controls) {
        const back = new THREE.Vector3(-Math.sin(state.yaw) * 14, 7.5, -Math.cos(state.yaw) * 14);
        const desiredCam = state.pos.clone().add(back);
        camera.position.lerp(desiredCam, 1 - Math.exp(-dt * 5.5));
        const lookAhead = state.pos.clone().add(new THREE.Vector3(Math.sin(state.yaw) * 4, 1.4, Math.cos(state.yaw) * 4));
        controls.target.lerp(lookAhead, 1 - Math.exp(-dt * 7));
      }

      return {
        kmh: Math.round(Math.abs(state.speed) * 3.5),
      };
    },
  };
}
