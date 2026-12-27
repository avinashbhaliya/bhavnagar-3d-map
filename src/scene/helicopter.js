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
 * Creates a realistic stylized 3D Helicopter with streamlined fuselage,
 * wraparound cockpit, 4-blade rotor, tail stabilizer, navigation strobes,
 * and a front searchlight + SpotLight beam.
 */
export function createHelicopter(scene) {
  const heli = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.25 });
  const liveryMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.2 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.4 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: '#0284c7',
    emissiveIntensity: 0.28,
    roughness: 0.1,
    metalness: 0.7,
  });

  // 1. Streamlined Teardrop Fuselage (Lathe along Z)
  const hullPts = [
    new THREE.Vector2(0.01, 2.2),
    new THREE.Vector2(0.45, 1.9),
    new THREE.Vector2(0.82, 1.2),
    new THREE.Vector2(0.95, 0.3),
    new THREE.Vector2(0.92, -0.7),
    new THREE.Vector2(0.65, -1.5),
    new THREE.Vector2(0.24, -2.1),
  ];
  const hullGeo = new THREE.LatheGeometry(hullPts, 16);
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.scale(0.92, 0.88, 1);
  const fuselage = new THREE.Mesh(hullGeo, bodyMat);
  fuselage.position.y = 0.95;
  fuselage.castShadow = true;
  heli.add(fuselage);

  // Red/Gold side livery band
  const stripeGeo = new THREE.CylinderGeometry(0.91, 0.88, 1.7, 16);
  stripeGeo.rotateX(Math.PI / 2);
  stripeGeo.scale(0.95, 0.36, 1);
  const stripe = new THREE.Mesh(stripeGeo, liveryMat);
  stripe.position.set(0, 0.76, -0.15);
  heli.add(stripe);

  // Wraparound Tinted Cockpit Canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.84, 16, 12), glassMat);
  canopy.scale.set(0.92, 0.72, 1.28);
  canopy.position.set(0, 1.08, 0.95);
  heli.add(canopy);

  // Top Turbine Engine Cowling + Exhausts
  const cowling = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 1.65), liveryMat);
  cowling.position.set(0, 1.72, -0.35);
  heli.add(cowling);

  for (const ex of [-0.22, 0.22]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 8), darkMetalMat);
    exhaust.rotation.x = Math.PI / 2.3;
    exhaust.position.set(ex, 1.78, -1.25);
    heli.add(exhaust);
  }

  // 2. Tail Boom + Vertical Fin + Horizontal Stabilizers
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 3.2, 10), bodyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 1.05, -3.2);
  heli.add(tailBoom);

  const vertFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.65), liveryMat);
  vertFin.position.set(0, 1.55, -4.65);
  vertFin.rotation.x = -0.25;
  heli.add(vertFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.42), goldTrimMat);
  hStab.position.set(0, 1.05, -4.1);
  heli.add(hStab);

  // 3. Landing Skids + Angled Struts
  for (const sx of [-0.72, 0.72]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.1, 8), darkMetalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.12, 0.25);
    heli.add(skid);

    for (const sz of [-0.65, 0.85]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), darkMetalMat);
      strut.position.set(sx * 0.82, 0.42, sz);
      strut.rotation.z = sx > 0 ? 0.35 : -0.35;
      heli.add(strut);
    }
  }

  // 4. Rotor Mast + 4-Blade Main Rotor
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 8), darkMetalMat);
  mast.position.set(0, 2.02, -0.15);
  heli.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.22, -0.15);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), goldTrimMat);
  mainRotor.add(hub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 2.9), darkMetalMat);
    blade.position.z = 1.45;
    const arm = new THREE.Group();
    arm.rotation.y = (b * Math.PI) / 2;
    arm.add(blade);
    mainRotor.add(arm);
  }
  heli.add(mainRotor);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.16, 1.68, -4.7);
  const tb1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.12), darkMetalMat);
  const tb2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.05), darkMetalMat);
  tailRotor.add(tb1, tb2);
  heli.add(tailRotor);

  // 5. Front Searchlight / Headlight + Volumetric Light Cone + SpotLight
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 10), darkMetalMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.52, 1.98);
  heli.add(lampHousing);

  const lampLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#fffbeb' })
  );
  lampLens.position.set(0, 0.52, 2.1);
  heli.add(lampLens);

  // Volumetric searchlight cone pointing forward & downward
  const coneGeo = new THREE.ConeGeometry(3.4, 19, 16, 1, true);
  coneGeo.translate(0, -9.5, 0);
  coneGeo.rotateX(-Math.PI / 2.6);
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#fef3c7',
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lightCone = new THREE.Mesh(coneGeo, coneMat);
  lightCone.position.set(0, 0.52, 2.12);
  heli.add(lightCone);

  const spot = new THREE.SpotLight('#fff7d6', 8, 55, Math.PI / 5.5, 0.55, 1.2);
  spot.position.set(0, 0.52, 2.15);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -10, 18);
  heli.add(spotTarget);
  spot.target = spotTarget;
  heli.add(spot);

  // Blinking tail strobe light
  const strobeMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), strobeMat);
  strobe.position.set(0, 2.18, -4.82);
  heli.add(strobe);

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
  let nightActive = false;
  const syncLight = () => {
    lampLens.visible = nightActive;
    lightCone.visible = nightActive;
    spot.visible = nightActive;
    spot.intensity = nightActive ? 8 : 0;
  };
  syncLight();
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    setNightMode(isNight) {
      nightActive = Boolean(isNight);
      syncLight();
    },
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

      mainRotor.rotation.y = time * 28;
      tailRotor.rotation.x = time * 32;
      strobe.visible = nightActive && Math.sin(time * 9) > 0.35;

      flightProgress = (flightProgress + dt * 0.016) % 1; // ~62s full district grand loop

      tourCurve.getPointAt(flightProgress, tmpPos);
      tourCurve.getTangentAt(flightProgress, tmpTan);

      heli.position.copy(tmpPos);
      heli.position.y += Math.sin(time * 2.5) * 0.4;
      heli.lookAt(tmpPos.x + tmpTan.x, heli.position.y, tmpPos.z + tmpTan.z);

      const isPortrait = camera && camera.aspect < 1;
      heli.scale.setScalar(isPortrait ? 0.68 : 1.0);

      // Smooth wide follow-cam showing the helicopter + surrounding city/district
      if (camera && controls) {
        const backDist = isPortrait ? -42 : -34;
        const sideX = isPortrait ? 8 : 14;
        const liftY = isPortrait ? 26 : 24;
        const camOffset = tmpTan.clone().multiplyScalar(backDist).add(new THREE.Vector3(sideX, liftY, isPortrait ? 10 : 14));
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
