import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { getRiverFlowAt, isOnRoadOrRiver } from './placementCheck.js';
import { getTerrainPBR } from './pbrTextures.js';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const WORLD_SCALE = 1.4;

/**
 * Eastern coastline X coordinate as a function of Z (North to South),
 * calibrated to match 1.4x GPS-projected Bhavnagar, Ghogha, Koliyak, Alang & Mahuva.
 */
export function getCoastX(z) {
  const sz = z / WORLD_SCALE;
  let cx = 88;
  if (sz < -33) {
    cx = 64 + smoothstep(-160, -33, sz) * 28; // Bhal -> Bhavnagar Creek
  } else if (sz < -6) {
    cx = 92 + smoothstep(-33, -6, sz) * 24; // Ghogha peninsula bulge
  } else if (sz < 22) {
    cx = 116 - smoothstep(-6, 22, sz) * 14; // Ghogha -> Koliyak bay
  } else if (sz < 80) {
    cx = 102 - smoothstep(22, 80, sz) * 16; // Koliyak -> Alang
  } else {
    cx = 86 - smoothstep(80, 185, sz) * 134; // Alang -> Mahuva south-west curve
  }
  cx += Math.sin(sz * 0.065) * 3.2 + Math.cos(sz * 0.16) * 1.4;
  return cx * WORLD_SCALE;
}

const BORDER_POLY = [
  [105, -199],
  [21, -203],
  [-35, -168],
  [-77, -101],
  [-161, -34],
  [-175, 50],
  [-151, 151],
  [-95, 255],
  [-75, 255],
];

/**
 * Returns true if (x, z) is inside Bhavnagar District's yellow boundary line.
 */
export function isInsideBhavnagarDistrict(x, z) {
  if (z < -203 || z > 256 || x > getCoastX(z) + 2) return false;
  for (let i = 1; i < BORDER_POLY.length - 1; i++) {
    const [x0, z0] = BORDER_POLY[i];
    const [x1, z1] = BORDER_POLY[i + 1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / (z1 - z0 || 1);
      const minX = x0 + t * (x1 - x0);
      return x >= minX;
    }
  }
  return x >= -95;
}

/**
 * Terrain height at world (x, z). Sea level is y = 0.
 */
export function getBankTerrainHeight(x, z) {
  const coast = getCoastX(z);
  const eastCoast = 302.4 + Math.sin(z * 0.018) * 19.6; // Across Gulf of Khambhat (Bharuch/Dahej & Surat)
  const distToSea = coast - x;

  // Across the Gulf (Bharuch / Surat context land)
  if (x > eastCoast) {
    const eastShore = smoothstep(0, 24, x - eastCoast);
    return 0.25 + eastShore * 2.2 + Math.sin(x * 0.022 + z * 0.022) * 0.4 * eastShore;
  }

  // Underwater seabed slope into Gulf of Khambhat
  if (distToSea < 0) {
    const eastDist = eastCoast - x;
    if (eastDist < 38) {
      return -0.35 - smoothstep(0, 38, eastDist) * 4.5;
    }
    const depth = smoothstep(0, -60, distToSea);
    return -0.4 - depth * 5.2;
  }

  // Coastal beach transition -> inland plains
  const shore = smoothstep(0, 18, distToSea);
  let h = 0.3 + shore * 2.1;

  // Gentle natural undulation
  h += (Math.sin(x * 0.027 + z * 0.019) * 0.65 + Math.cos(x * 0.015 - z * 0.028) * 0.85) * shore;

  // Shatrunjaya Hill (Palitana) at (-36.12, 57.12) — broad summit plateau supporting temple terrace
  const dPalitana = Math.hypot(x + 36.12, z - 57.12);
  const dPalEff = Math.max(0, dPalitana - 6.0);
  h += 16.0 * Math.exp(-(dPalEff * dPalEff) / 220);

  // Shetrunji Dam & Reservoir Valley flattening (-52.0, 77.5) so elongated reservoir & dam stay flat below the hill
  const dDam = Math.hypot(x + 52.0, z - 77.5);
  if (dDam < 22) {
    const flatBlend = 1 - smoothstep(12, 22, dDam);
    h = h * (1 - flatBlend) + 2.35 * flatBlend;
  }

  // Sihor Hills at (21.7, -26.6)
  const dSihor = Math.hypot(x - 21.7, z + 26.6);
  h += 5.4 * Math.exp(-(dSihor * dSihor) / 600);

  // Takhteshwar Hillock in Bhavnagar City (102.9, -46.34)
  const dTakht = Math.hypot(x - 102.9, z + 46.34);
  h += 3.8 * Math.exp(-(dTakht * dTakht) / 140);

  // Talaja Hill (51.1, 128.94)
  const dTalaja = Math.hypot(x - 51.1, z - 128.94);
  h += 5.0 * Math.exp(-(dTalaja * dTalaja) / 260);

  // Jesar / South-Western Hills (-114.94, 120.54)
  const dJesar = Math.hypot(x + 114.94, z - 120.54);
  h += 6.5 * Math.exp(-(dJesar * dJesar) / 1050);

  // Western border gentle plateau
  if (x < -170) {
    h += smoothstep(-170, -245, x) * 2.5;
  }

  // Bortalav (Gaurishankar Lake) depression near (84, -54.6)
  const dLake = Math.hypot(x - 84, z + 54.6);
  if (dLake < 13) {
    h -= (1 - smoothstep(5, 13, dLake)) * 1.9;
  }

  return h;
}

/**
 * Full terrain height including carved deeper riverbeds & sloped riverbanks.
 */
export function getTerrainHeight(x, z) {
  let h = getBankTerrainHeight(x, z);
  const coast = getCoastX(z);
  const dDam = Math.hypot(x + 52.0, z - 77.5);
  const inDamReservoir = x <= -39.2 && dDam < 14;
  if (x < coast - 5 && !inDamReservoir) {
    const flow = getRiverFlowAt(x, z);
    if (flow.dist < 5.6) {
      h -= (1 - smoothstep(0.9, 5.6, flow.dist)) * 1.35;
    }
  }
  return h;
}

/**
 * Creates the Bhavnagar District terrain, Gulf of Khambhat water, sky dome,
 * Shatrunji river ribbon, Bortalav lake, and instanced regional vegetation.
 */
export function createTerrain(scene) {
  // 1. Sky Dome (supports Day / Sunset / Night + Stars)
  const sunDir = new THREE.Vector3(0.45, 0.72, 0.35).normalize();
  const skyGeo = new THREE.SphereGeometry(2200, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: sunDir },
      uNight: { value: 0 },
      uSunset: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      uniform float uNight;
      uniform float uSunset;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        float y = vDir.y;
        vec3 dayZenith = vec3(0.18, 0.44, 0.78);
        vec3 dayHor = vec3(0.88, 0.82, 0.72);
        vec3 sunZenith = vec3(0.18, 0.16, 0.42);
        vec3 sunHor = vec3(0.98, 0.52, 0.28);
        vec3 nightZenith = vec3(0.02, 0.04, 0.11);
        vec3 nightHor = vec3(0.06, 0.11, 0.20);

        vec3 zenith = mix(mix(dayZenith, sunZenith, uSunset), nightZenith, uNight);
        vec3 horizon = mix(mix(dayHor, sunHor, uSunset), nightHor, uNight);
        vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.55, y));
        col = mix(horizon * 0.85, col, smoothstep(-0.08, 0.04, y));

        float s = max(dot(vDir, uSun), 0.0);
        vec3 sunCol = mix(vec3(1.0, 0.85, 0.6), vec3(1.0, 0.48, 0.2), uSunset);
        col += sunCol * pow(s, 14.0) * (0.45 + uSunset * 0.55) * (1.0 - uNight);

        // Twinkling stars at night
        if (uNight > 0.05 && y > 0.05) {
          float star = step(0.9965, hash(floor(vDir * 240.0)));
          col += vec3(0.9, 0.95, 1.0) * star * uNight * smoothstep(0.05, 0.35, y);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Terrain Mesh (1040 x 980 to include surrounding districts & across-gulf coast at 1.4x)
  const segs = 260;
  const geo = new THREE.PlaneGeometry(1040, 980, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(36, 0, 12);

  const pos = geo.attributes.position;
  const colors = [];
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const isDistrict = isInsideBhavnagarDistrict(x, z);

    if (y < 0.15) {
      // Seabed sand
      col.set('#c9b890');
    } else if (y < 1.1) {
      // Coastal beach / mudflats
      col.set('#e0cfa6');
    } else if (!isDistrict) {
      // Neighboring Saurashtra/Gujarat districts (muted)
      col.set('#b8b49c');
    } else if (z < -126 && x > 12) {
      // Velavadar / Bhal golden savannah grasslands
      col.set('#c9b36b').lerp(new THREE.Color('#8ea052'), 0.35 + 0.2 * Math.sin(x * 0.08 + z * 0.06));
    } else if (y > 6.5) {
      // Shatrunjaya / rocky hills
      col.set('#8f846e').lerp(new THREE.Color('#6b7a4b'), clamp((12 - y) / 6));
    } else if (z > 182) {
      // Mahuva lush green belt
      col.set('#689448');
    } else {
      // Fertile Bhavnagar plains
      const n = 0.5 + 0.5 * Math.sin(x * 0.035 + z * 0.025);
      col.set('#84a356').lerp(new THREE.Color('#a4ab66'), n * 0.45);
    }

    // Sloped sandy/earthy riverbanks on both sides of rivers
    if (y > 0.15 && isDistrict) {
      const rDist = getRiverFlowAt(x, z).dist;
      if (rDist < 4.8) {
        const bankBlend = 1 - smoothstep(1.5, 4.8, rDist);
        col.lerp(new THREE.Color('#bda775'), bankBlend * 0.85);
      }
    }

    colors.push(col.r, col.g, col.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainPBR = getTerrainPBR();
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: terrainPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: terrainPBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Seamless outer mainland Gujarat extensions (North & West behind Ahmedabad, Botad, Amreli)
  const outerLandMat = new THREE.MeshStandardMaterial({
    color: '#b8b49c',
    normalMap: terrainPBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: terrainPBR.roughnessMap,
    roughness: 0.95,
    metalness: 0.0,
  });
  const northMainland = new THREE.Mesh(new THREE.PlaneGeometry(2800, 1400), outerLandMat);
  northMainland.rotation.x = -Math.PI / 2;
  northMainland.position.set(100, 2.3, -1170);
  scene.add(northMainland);

  const westMainland = new THREE.Mesh(new THREE.PlaneGeometry(1400, 2800), outerLandMat);
  westMainland.rotation.x = -Math.PI / 2;
  westMainland.position.set(-1180, 2.5, 100);
  scene.add(westMainland);

  const eastMainland = new THREE.Mesh(new THREE.PlaneGeometry(1400, 2800), outerLandMat);
  eastMainland.rotation.x = -Math.PI / 2;
  eastMainland.position.set(1250, 2.3, 100);
  scene.add(eastMainland);

  // 3. Gulf of Khambhat Animated Water Plane
  const waterGeo = new THREE.PlaneGeometry(1350, 1350, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: sunDir },
      uCam: { value: new THREE.Vector3() },
      uNight: { value: 0 },
      uSunset: { value: 0 },
    },
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSun;
      uniform vec3 uCam;
      uniform float uNight;
      uniform float uSunset;
      varying vec3 vW;

      float wave(vec2 p) {
        return sin(p.x * 0.35 + uTime * 1.4) * 0.4
             + sin(p.y * 0.28 - uTime * 1.1) * 0.4
             + sin((p.x + p.y) * 0.7 + uTime * 2.0) * 0.2;
      }

      void main() {
        vec2 e = vec2(0.25, 0.0);
        vec3 n = normalize(vec3(
          wave(vW.xz - e.xy) - wave(vW.xz + e.xy),
          2.8,
          wave(vW.xz - e.yx) - wave(vW.xz + e.yx)
        ));
        vec3 v = normalize(uCam - vW);
        vec3 r = reflect(-v, n);
        float fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(n, v), 0.0), 4.5);
        vec3 daySky = mix(vec3(0.85, 0.84, 0.76), vec3(0.24, 0.54, 0.84), smoothstep(0.0, 0.55, r.y));
        vec3 sunSky = mix(vec3(0.96, 0.52, 0.28), vec3(0.22, 0.18, 0.42), smoothstep(0.0, 0.55, r.y));
        vec3 nightSky = mix(vec3(0.06, 0.11, 0.20), vec3(0.02, 0.04, 0.10), smoothstep(0.0, 0.55, r.y));
        vec3 sky = mix(mix(daySky, sunSky, uSunset), nightSky, uNight);

        vec3 sea = mix(vec3(0.05, 0.34, 0.42), vec3(0.02, 0.20, 0.30), smoothstep(20.0, 220.0, length(uCam - vW)));
        // Northern Gulf of Khambhat shallow tidal mudflats (brownish-tan silt)
        float northSilt = smoothstep(7.0, -126.0, vW.z) * smoothstep(259.0, 100.0, vW.x);
        float eastSilt = smoothstep(245.0, 305.0, vW.x) * smoothstep(154.0, -56.0, vW.z);
        float mudMask = clamp(max(northSilt * 0.75, eastSilt * 0.65), 0.0, 0.85);
        sea = mix(sea, vec3(0.42, 0.35, 0.24), mudMask);
        sea *= mix(1.0, 0.25, uNight);
        vec3 c = mix(sea, sky, fresnel * 0.62);
        c += vec3(1.0, 0.9, 0.7) * pow(max(dot(r, uSun), 0.0), 140.0) * (2.2 * (1.0 - uNight * 0.8));
        gl_FragColor = vec4(c, 0.58);
      }
    `,
  });
  const isMobileDevice =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent || ''));
  const reflSize = isMobileDevice ? 256 : 512;
  const reflectorGeo = new THREE.PlaneGeometry(1350, 1350);
  const waterReflector = new Reflector(reflectorGeo, {
    clipBias: 0.003,
    textureWidth: reflSize,
    textureHeight: reflSize,
    color: 0x5c8b99,
  });
  waterReflector.rotation.x = -Math.PI / 2;
  waterReflector.position.y = 0.04;
  scene.add(waterReflector);

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.05;
  scene.add(waterMesh);

  // 3b. Sea-Level Shoreline Foam Ribbon (where sea touches Bhavnagar & Bharuch land)
  const createShoreLine = (xFn, zStart, zEnd, colorHex, opacity) => {
    const pts = [];
    for (let z = zStart; z <= zEnd; z += 2) {
      pts.push(new THREE.Vector3(xFn(z), 0.12, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 120, 0.42, 4, false);
    tubeGeo.scale(1, 0.2, 1);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
    });
    const mesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(mesh);
    return mesh;
  };
  const bhavnagarShore = createShoreLine(getCoastX, -330, 320, '#e0f7ff', 0.72);
  createShoreLine((z) => 302.4 + Math.sin(z * 0.018) * 19.6, -330, 320, '#cdeeff', 0.45);

  // 3c. Bhavnagar District Boundary Line & Border Posts (separating Under-Development neighbors)
  const borderPts = [
    [getCoastX(-199), -199],
    [21, -203],
    [-35, -168],
    [-77, -101],
    [-161, -34],
    [-175, 50],
    [-151, 151],
    [-95, 255],
    [getCoastX(255), 255],
  ].map(([bx, bz]) => new THREE.Vector3(bx, getTerrainHeight(bx, bz) + 0.55, bz));
  const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
  const borderLine = new THREE.Line(
    borderGeo,
    new THREE.LineBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: 0.85 })
  );
  scene.add(borderLine);

  const postMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 });
  const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.4, 6);
  for (let i = 1; i < borderPts.length - 1; i++) {
    const bp = borderPts[i];
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(bp.x, bp.y + 0.2, bp.z);
    scene.add(post);
  }

  // 4. Bortalav (Gaurishankar Lake) near Bhavnagar City
  const lakeGeo = new THREE.CircleGeometry(8.6, 24);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new THREE.MeshPhysicalMaterial({
    color: '#25799e',
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.position.set(84, 1.35, -54.6);
  scene.add(lake);

  // 5. Instanced Regional Trees (scattered across plains)
  const treeCount = 900;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.2, 6);
  trunkGeo.translate(0, 0.6, 0);
  const crownGeo = new THREE.ConeGeometry(0.85, 1.8, 7);
  crownGeo.translate(0, 2.0, 0);

  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.9 }),
    treeCount
  );
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: '#3b7a38', roughness: 0.85 }),
    treeCount
  );

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const obstacles = [];
  let placed = 0;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 3200 && placed < treeCount; i++) {
    const x = -190 + rand() * 355;
    const z = -225 + rand() * 490;
    const coast = getCoastX(z);
    if (x > coast - 5) continue;

    // Sparse in Velavadar savannah, denser in Mahuva / Victoria Park / hills
    const inMahuva = z > 176;
    const inPark = Math.hypot(x - 89.6, z + 54.6) < 18;
    const inVelavadar = z < -126 && x > 12;
    if (inVelavadar && rand() < 0.82) continue;
    if (!inMahuva && !inPark && rand() < 0.45) continue;

    const y = getTerrainHeight(x, z);
    if (y < 1.0) continue;
    if (isOnRoadOrRiver(x, z, 2.6, 2.8)) continue;
    // Keep Shatrunjaya summit fort & ghat steps completely clear of trees
    if (Math.hypot(x + 36.12, z - 57.12) < 10.5) continue;
    if (Math.hypot(x + 26.8, z - 47.8) < 6.5) continue;

    const sc = 0.7 + rand() * 0.75;
    dummy.position.set(x, y - 0.1, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (inMahuva ? 1.3 : 1.0), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    crowns.setMatrixAt(placed, dummy.matrix);
    cColor.setHSL(0.28 + rand() * 0.06, 0.48, 0.28 + rand() * 0.14);
    crowns.setColorAt(placed, cColor);
    obstacles.push({ x, z, r: 0.55 * sc });
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  scene.add(trunks, crowns);

  let currentTideLevel = 0.5;
  let tideLocked = false;

  return {
    obstacles,
    getTideLevel() {
      return currentTideLevel;
    },
    setTideLocked(locked) {
      tideLocked = Boolean(locked);
    },
    setAtmosphere(mode) {
      const isNight = mode === 'night' ? 1 : 0;
      const isSunset = mode === 'sunset' ? 1 : 0;
      skyMat.uniforms.uNight.value = isNight;
      skyMat.uniforms.uSunset.value = isSunset;
      waterMat.uniforms.uNight.value = isNight;
      waterMat.uniforms.uSunset.value = isSunset;
      if (waterReflector.material?.uniforms?.color) {
        waterReflector.material.uniforms.color.value.set(
          isNight ? 0x1e3346 : isSunset ? 0x7c5a52 : 0x5c8b99
        );
      }
    },
    update(time, cameraPos) {
      waterMat.uniforms.uTime.value = time;
      waterMat.uniforms.uCam.value.copy(cameraPos);
      // Nishkalank Mahadev tide cycle (locks at low tide during Darshan so sea stays calm & open)
      const tideWave = Math.sin(time * 0.42);
      if (tideLocked) {
        currentTideLevel += (0.04 - currentTideLevel) * 0.08;
      } else {
        currentTideLevel = tideWave * 0.5 + 0.5;
      }
      const tideOffset = (currentTideLevel - 0.5) * 0.68 + 0.33;
      waterReflector.position.y = 0.04 + tideOffset;
      waterMesh.position.y = 0.05 + tideOffset;
      bhavnagarShore.position.y = tideOffset;
      bhavnagarShore.material.opacity = 0.55 + 0.22 * Math.sin(time * 2.2);
    },
  };
}
