import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { REAL_ROUTES } from '../data/realRoutes.js';

/**
 * Creates a stylized 3D Helicopter that flies along real OSM road corridors
 * with spinning rotors and optional camera follow.
 */
export function createHelicopter(scene) {
  const heli = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.25,
    roughness: 0.15,
    metalness: 0.5,
  });

  // Fuselage
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 2.8), bodyMat);
  cabin.position.y = 0.8;
  cabin.castShadow = true;
  heli.add(cabin);

  // Cockpit nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), glassMat);
  nose.scale.set(0.95, 0.78, 1.2);
  nose.position.set(0, 0.8, 1.35);
  heli.add(nose);

  // Tail boom
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.8, 8), bodyMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.95, -2.5);
  heli.add(tail);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.6), accentMat);
  fin.position.set(0, 1.35, -3.7);
  heli.add(fin);

  // Landing skids
  for (const sx of [-0.65, 0.65]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), accentMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.12, 0.1);
    heli.add(skid);
  }

  // Spinning Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.65, 0);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.05, 0.24), accentMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 4.8), accentMat);
  mainRotor.add(blade1, blade2);
  heli.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.14), accentMat);
  tailRotor.position.set(0.16, 1.35, -3.75);
  heli.add(tailRotor);

  heli.visible = false;
  scene.add(heli);

  let activeCurve = null;
  let activeRoute = null;
  let flightProgress = 0;
  let flying = false;

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    startRoute(routeId) {
      const route = REAL_ROUTES.find((r) => r.id === routeId);
      if (!route) return null;
      const pts = route.points.map(([x, z]) => {
        const y = Math.max(2, getTerrainHeight(x, z)) + 11;
        return new THREE.Vector3(x, y, z);
      });
      activeCurve = new THREE.CatmullRomCurve3(pts);
      activeRoute = route;
      flightProgress = 0;
      flying = true;
      heli.visible = true;
      return route;
    },
    stop() {
      flying = false;
      heli.visible = false;
      activeRoute = null;
    },
    isFlying() {
      return flying;
    },
    getRoute() {
      return activeRoute;
    },
    update(dt, time, camera, controls) {
      if (!flying || !activeCurve) return null;

      mainRotor.rotation.y = time * 26;
      tailRotor.rotation.x = time * 30;

      flightProgress += dt * 0.085; // ~12 seconds per route
      if (flightProgress >= 1) {
        flightProgress = 0; // loop smoothly until stopped
      }

      activeCurve.getPointAt(flightProgress, tmpPos);
      activeCurve.getTangentAt(flightProgress, tmpTan);

      heli.position.copy(tmpPos);
      heli.position.y += Math.sin(time * 3) * 0.35;
      heli.lookAt(tmpPos.x + tmpTan.x, heli.position.y, tmpPos.z + tmpTan.z);

      // Smoothly follow behind/above the helicopter
      if (camera && controls) {
        const camOffset = tmpTan.clone().multiplyScalar(-24).add(new THREE.Vector3(10, 16, 10));
        const desiredCam = heli.position.clone().add(camOffset);
        camera.position.lerp(desiredCam, 1 - Math.exp(-dt * 3.5));
        controls.target.lerp(heli.position, 1 - Math.exp(-dt * 4.5));
      }

      return {
        progress: flightProgress,
        kmCovered: (activeRoute.distanceKm * flightProgress).toFixed(1),
        totalKm: activeRoute.distanceKm,
      };
    },
  };
}
