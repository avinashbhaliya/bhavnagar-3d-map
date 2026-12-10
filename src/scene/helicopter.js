import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { PLACES } from '../data/bhavnagarData.js';

const TOUR_STOP_IDS = [
  'bhavnagar-city',
  'ghogha-roro',
  'nishkalank-mahadev',
  'alang',
  'taluka-talaja',
  'taluka-mahuva',
  'taluka-jesar',
  'taluka-gariadhar',
  'palitana',
  'taluka-sihor',
  'taluka-umrala',
  'taluka-vallabhipur',
  'velavadar',
];

/**
 * Creates a stylized 3D Helicopter that flies a continuous grand loop
 * over the entire Bhavnagar District (city + coastline + hills + talukas).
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

  const stops = TOUR_STOP_IDS.map((id) => PLACES.find((p) => p.id === id)).filter(Boolean);
  const tourPts = stops.map((p) => {
    const y = Math.max(2, getTerrainHeight(p.x, p.z)) + 16;
    return new THREE.Vector3(p.x, y, p.z);
  });
  const tourCurve = new THREE.CatmullRomCurve3(tourPts, true);

  let flightProgress = 0;
  let flying = false;
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    startDistrictTour() {
      flightProgress = 0;
      flying = true;
      heli.visible = true;
    },
    stop() {
      flying = false;
      heli.visible = false;
    },
    isFlying() {
      return flying;
    },
    update(dt, time, camera, controls) {
      if (!flying) return null;

      mainRotor.rotation.y = time * 26;
      tailRotor.rotation.x = time * 30;

      flightProgress = (flightProgress + dt * 0.016) % 1; // ~62s full district grand loop

      tourCurve.getPointAt(flightProgress, tmpPos);
      tourCurve.getTangentAt(flightProgress, tmpTan);

      heli.position.copy(tmpPos);
      heli.position.y += Math.sin(time * 2.5) * 0.4;
      heli.lookAt(tmpPos.x + tmpTan.x, heli.position.y, tmpPos.z + tmpTan.z);

      // Smooth wide follow-cam showing the helicopter + surrounding city/district
      if (camera && controls) {
        const camOffset = tmpTan.clone().multiplyScalar(-34).add(new THREE.Vector3(14, 24, 14));
        const desiredCam = heli.position.clone().add(camOffset);
        camera.position.lerp(desiredCam, 1 - Math.exp(-dt * 2.8));
        controls.target.lerp(heli.position, 1 - Math.exp(-dt * 3.8));
      }

      // Find nearest stop for HUD label
      let nearest = stops[0];
      let bestDist = Infinity;
      for (const s of stops) {
        const d = Math.hypot(s.x - tmpPos.x, s.z - tmpPos.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = s;
        }
      }

      return {
        progress: flightProgress,
        place: nearest,
      };
    },
  };
}
