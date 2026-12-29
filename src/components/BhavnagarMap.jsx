import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createTerrain, getCoastX, getTerrainHeight } from '../scene/terrain.js';
import { isClearForHouse, getNearestRoadPoint, HIGHWAY_CORRIDORS, DISTRICT_ROADS } from '../scene/placementCheck.js';
import { createHouseTextures } from '../scene/buildingTextures.js';
import { createLandmarks } from '../scene/landmarks.js';
import { createRoadsAndNature } from '../scene/roadsAndNature.js';
import { createHelicopter } from '../scene/helicopter.js';
import { createDriveVehicle } from '../scene/driveMode.js';
import { createPeople } from '../scene/people.js';
import { OVERVIEW_CAMERA, PLACES, NEIGHBOR_DISTRICTS } from '../data/bhavnagarData.js';
import { getCitizenOffset } from '../data/citizens.js';

export default function BhavnagarMap({
  lang,
  selectedId,
  flyCounter,
  citizens = [],
  highlightedCitizen = null,
  timeOfDay = 'day',
  heliActive = false,
  driveActive = false,
  driveVehicle = 'car',
  firstPerson = false,
  darshanActive = false,
  darshanWalkTrigger = 0,
  darshanExitTrigger = 0,
  garlandBurst = 0,
  biliBurst = 0,
  petalBurst = 0,
  driveInputRef = null,
  miniMapRef = null,
  captureRef = null,
  onHeliProgress,
  onDriveSpeed,
  onVehicleChange,
  onTideChange,
  onDarshanArrive,
  onDarshanExitDone,
  onSelectPlace,
  onSelectCitizen,
  onReady,
  onError,
}) {
  const mountRef = useRef(null);
  const pinRefs = useRef({});
  const ferryLabelRef = useRef(null);
  const citizenPinRefs = useRef({});
  const citizenAnchorsRef = useRef([]);
  const citizenGroupRef = useRef(null);
  const sceneSystemsRef = useRef({});
  const wasDriveActiveRef = useRef(false);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const highlightedCitizenRef = useRef(highlightedCitizen);
  highlightedCitizenRef.current = highlightedCitizen;
  const onHeliProgressRef = useRef(onHeliProgress);
  onHeliProgressRef.current = onHeliProgress;
  const onDriveSpeedRef = useRef(onDriveSpeed);
  onDriveSpeedRef.current = onDriveSpeed;
  const onVehicleChangeRef = useRef(onVehicleChange);
  onVehicleChangeRef.current = onVehicleChange;
  const driveVehicleRef = useRef(driveVehicle);
  driveVehicleRef.current = driveVehicle;
  const onTideChangeRef = useRef(onTideChange);
  onTideChangeRef.current = onTideChange;
  const onDarshanArriveRef = useRef(onDarshanArrive);
  onDarshanArriveRef.current = onDarshanArrive;
  const onDarshanExitDoneRef = useRef(onDarshanExitDone);
  onDarshanExitDoneRef.current = onDarshanExitDone;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const miniMapCanvasRef = useRef(miniMapRef);
  miniMapCanvasRef.current = miniMapRef;
  const flyStateRef = useRef({
    active: false,
    progress: 0,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#9dc3d8', 0.00085);

    let renderer;
    let composer;
    let bloomPass;
    let controls;
    let rafId = 0;
    let contextLostHandler;

    try {
      const containerW = Math.max(1, container.clientWidth);
      const containerH = Math.max(1, container.clientHeight);
      const camera = new THREE.PerspectiveCamera(52, containerW / containerH, 0.5, 3200);
      camera.position.set(...OVERVIEW_CAMERA.pos);

      const isMobile =
        containerW < 768 || /Mobi|Android/i.test(navigator.userAgent || '');
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: !isMobile,
      });
      if (captureRef) {
        captureRef.current = () => {
          renderer.render(scene, camera);
          return renderer.domElement.toDataURL('image/jpeg', 0.92);
        };
      }
      renderer.setClearColor('#9dc3d8', 1);
      renderer.setPixelRatio(isMobile ? 0.85 : Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.setSize(containerW, containerH);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = !isMobile;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      if (!isMobile) {
        composer = new EffectComposer(renderer);
        composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        composer.setSize(containerW, containerH);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(containerW, containerH),
          0.28, // strength (daytime subtle; boosted at sunset/night)
          0.42, // radius
          0.90  // high threshold so only HDR emissive lights bloom
        );
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
      }

      contextLostHandler = (ev) => {
        ev.preventDefault();
        onErrorRef.current?.('WebGL rendering context was lost. Please reload the 3D map.');
      };
      renderer.domElement.addEventListener('webglcontextlost', contextLostHandler);

      controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 4.5;
    controls.maxDistance = 780;
    controls.update();

    // Cancel automatic camera fly-to if user grabs the controls
    const stopFly = () => {
      flyStateRef.current.active = false;
    };
    controls.addEventListener('start', stopFly);

    // Lighting (crisp shadow bias + vibrant daylight contrast)
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#6b7d4c', 1.12);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff5df', 2.25);
    sun.position.set(240, 320, 180);
    sun.castShadow = !isMobile;
    const shadowSize = isMobile ? 512 : 1536;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 920;
    const d = 340;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const terrain = createTerrain(scene);
    const landmarks = createLandmarks(scene);
    const roadsAndNature = createRoadsAndNature(scene);
    const people = createPeople(scene);
    const helicopter = createHelicopter(scene);
    const driveSystem = createDriveVehicle(scene);
    const allStaticObstacles = [
      ...(terrain.obstacles || []),
      ...(landmarks.obstacles || []),
      ...(roadsAndNature.obstacles || []),
    ];
    driveSystem.setStaticObstacles(allStaticObstacles);
    driveSystem.setTrafficObstacles(roadsAndNature.trafficColliders || []);
    driveSystem.setAnimalObstacles(landmarks.animalColliders || []);
    driveSystem.setPeopleHitHandler((x, z, vx, vz, spd, r) => people.hitByVehicle(vx, vz, spd, x, z, r));
    people.setObstacles(allStaticObstacles);

    sceneSystemsRef.current = { scene, camera, controls, renderer, composer, bloomPass, hemi, sun, terrain, landmarks, roadsAndNature, helicopter, driveSystem };

    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('reel') === '1') {
      window.__REEL_CAM__ = {
        setCam(x, y, z, tx, ty, tz) {
          window.__REEL_CAM_LOCKED__ = true;
          flyStateRef.current.active = false;
          camera.position.set(x, y, z);
          controls.target.set(tx, ty, tz);
          camera.lookAt(tx, ty, tz);
        },
        unlockCam() {
          window.__REEL_CAM_LOCKED__ = false;
        },
        getFerryCam() {
          const out = new THREE.Vector3();
          if (landmarks.getFerryPosition(out)) {
            return { x: out.x, y: out.y - 7.5, z: out.z };
          }
          return { x: 185, y: 1.5, z: 12 };
        },
        getNearestTrafficCar() {
          const list = roadsAndNature.trafficColliders || [];
          return list.find((c) => c && c.vehicleType === 'car' && Math.abs(c.x) < 160 && Math.abs(c.z) < 160) || null;
        },
        spawnWalkAt(x, z, yaw = 0) {
          window.__REEL_CAM_LOCKED__ = false;
          driveSystem.start('person', x, z, yaw, camera, controls);
        },
      };
    }

    const citizenGroup = new THREE.Group();
    scene.add(citizenGroup);
    citizenGroupRef.current = citizenGroup;

    // Precompute world anchor points for each place's 3D pin + neighbor context labels
    const placeAnchors = [
      ...PLACES.map((p) => {
        const groundY = Math.max(0.5, getTerrainHeight(p.x, p.z));
        const pinHeight = p.kind === 'landmark' ? 9.5 : 5.5;
        return {
          id: p.id,
          kind: p.kind,
          pos: new THREE.Vector3(p.x, groundY + pinHeight, p.z),
        };
      }),
      ...NEIGHBOR_DISTRICTS.map((n) => {
        const groundY = n.kind === 'sea' ? 0.5 : Math.max(1, getTerrainHeight(n.x, n.z));
        return {
          id: n.id,
          kind: n.kind,
          pos: new THREE.Vector3(n.x, groundY + 4.5, n.z),
        };
      }),
    ];

    // Save camera/controls refs for fly-to triggers
    flyStateRef.current.camera = camera;
    flyStateRef.current.controls = controls;

    const projVec = new THREE.Vector3();
    let lastTime = performance.now();
    let elapsed = 0;
    let rafId = 0;

    let firstFrameNotified = false;
    const animate = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // Smooth camera fly-to animation
      const fs = flyStateRef.current;
      if (fs.active) {
        fs.progress = Math.min(1, fs.progress + dt * 1.15);
        const t = fs.progress < 0.5
          ? 4 * fs.progress * fs.progress * fs.progress
          : 1 - Math.pow(-2 * fs.progress + 2, 3) / 2;
        camera.position.lerpVectors(fs.startPos, fs.endPos, t);
        controls.target.lerpVectors(fs.startTarget, fs.endTarget, t);
        if (fs.progress >= 1) fs.active = false;
      }

      if (driveSystem.isActive()) {
        const dInfo = driveSystem.update(dt, camera, controls);
        if (dInfo?.freeOrbitWalk) {
          // Lock polar angle cleanly to Image 1 elevated 3rd-person view — never allow top-down overhead
          controls.minPolarAngle = 0.96;
          controls.maxPolarAngle = 1.22;
          controls.minDistance = 6.0;
          controls.maxDistance = 12.5;
          controls.enabled = true;
          controls.update();
        } else {
          controls.enabled = false;
        }
        if (dInfo && onDriveSpeedRef.current && Math.floor(elapsed * 5) !== Math.floor((elapsed - dt) * 5)) {
          onDriveSpeedRef.current(dInfo);
        }
        // Lightweight 10-FPS Mini Road Map draw (zero React re-renders)
        const mmCanvas = miniMapCanvasRef.current?.current;
        if (mmCanvas && Math.floor(elapsed * 10) !== Math.floor((elapsed - dt) * 10)) {
          const ctx = mmCanvas.getContext('2d');
          const ds = driveSystem.getState();
          if (ctx && ds.active) {
            const mw = mmCanvas.width;
            const mh = mmCanvas.height;
            const scale = 0.85;
            const cx = mw * 0.5;
            const cy = mh * 0.5;
            ctx.clearRect(0, 0, mw, mh);
            ctx.fillStyle = 'rgba(11, 28, 42, 0.92)';
            ctx.fillRect(0, 0, mw, mh);

            // District roads
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (const pts of DISTRICT_ROADS) {
              ctx.beginPath();
              pts.forEach(([rx, rz], idx) => {
                const sx = cx + (rx - ds.x) * scale;
                const sy = cy + (rz - ds.z) * scale;
                if (idx === 0) ctx.moveTo(sx, sy);
                else ctx.lineTo(sx, sy);
              });
              ctx.stroke();
            }

            // Highways
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 3.2;
            for (const route of HIGHWAY_CORRIDORS) {
              ctx.beginPath();
              route.points.forEach(([rx, rz], idx) => {
                const sx = cx + (rx - ds.x) * scale;
                const sy = cy + (rz - ds.z) * scale;
                if (idx === 0) ctx.moveTo(sx, sy);
                else ctx.lineTo(sx, sy);
              });
              ctx.stroke();
            }

            // Nearby traffic dots
            const tList = roadsAndNature.trafficColliders || [];
            for (let ti = 0; ti < tList.length; ti++) {
              const tc = tList[ti];
              if (!tc || Math.abs(tc.x) > 500) continue;
              const tx = cx + (tc.x - ds.x) * scale;
              const ty = cy + (tc.z - ds.z) * scale;
              if (tx >= 2 && tx <= mw - 2 && ty >= 2 && ty <= mh - 2) {
                ctx.fillStyle = tc.vehicleType === 'bike' ? '#38bdf8' : '#f87171';
                ctx.beginPath();
                ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Player directional arrow at center
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-ds.yaw + Math.PI);
            ctx.fillStyle = '#34d399';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, -6.5);
            ctx.lineTo(4.8, 5);
            ctx.lineTo(0, 2.6);
            ctx.lineTo(-4.8, 5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      } else if (!window.__REEL_CAM_LOCKED__) {
        controls.minPolarAngle = 0;
        controls.maxPolarAngle = Math.PI * 0.46;
        controls.minDistance = 4.5;
        controls.maxDistance = 780;
        controls.enabled = true;
        controls.update();
      }
      terrain.update(elapsed, camera.position);
      if (onTideChangeRef.current && Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2)) {
        onTideChangeRef.current(terrain.getTideLevel());
      }
      const liveCamDist = camera.position.distanceTo(controls.target);
      landmarks.update(elapsed);
      roadsAndNature.update(elapsed);
      people.update(elapsed, dt, roadsAndNature.trafficColliders, camera.position, liveCamDist);

      if (helicopter.isFlying()) {
        const info = helicopter.update(dt, elapsed, camera, controls);
        if (info && onHeliProgressRef.current && Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
          onHeliProgressRef.current(info);
        }
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (!firstFrameNotified) {
        firstFrameNotified = true;
        onReadyRef.current?.();
      }

      // Project 3D pins to 2D screen coordinates with zoom-level LOD & viewport safe clamping
      const camDist = camera.position.distanceTo(controls.target);
      const isZoomedIn = camDist <= 230;
      const w = container.clientWidth;
      const h = container.clientHeight;
      const padX = w < 768 ? 58 : 72;
      const safeTop = w < 768 ? 130 : 86;
      const safeBot = w < 768 ? h - 66 : h - 42;

      for (const anchor of placeAnchors) {
        const el = pinRefs.current[anchor.id];
        if (!el) continue;

        const isDetailOnly = anchor.kind === 'landmark' || anchor.kind === 'highway';
        if (isDetailOnly && !isZoomedIn && selectedIdRef.current !== anchor.id) {
          el.style.display = 'none';
          continue;
        }

        projVec.copy(anchor.pos).project(camera);
        const visible =
          projVec.z < 1 &&
          Math.abs(projVec.x) <= 1.02 &&
          Math.abs(projVec.y) <= 1.02;
        if (!visible) {
          el.style.display = 'none';
        } else {
          const rawLeft = (projVec.x * 0.5 + 0.5) * w;
          const rawTop = (-projVec.y * 0.5 + 0.5) * h;
          el.style.display = 'inline-flex';
          el.style.left = `${Math.max(padX, Math.min(w - padX, rawLeft))}px`;
          el.style.top = `${Math.max(safeTop, Math.min(safeBot, rawTop))}px`;
        }
      }

      // Project sailing Ro-Ro Ferry label
      if (ferryLabelRef.current && landmarks.getFerryPosition(projVec)) {
        projVec.project(camera);
        const fVisible =
          projVec.z < 1 &&
          Math.abs(projVec.x) <= 1.02 &&
          Math.abs(projVec.y) <= 1.02;
        if (!fVisible) {
          ferryLabelRef.current.style.display = 'none';
        } else {
          const rawLeft = (projVec.x * 0.5 + 0.5) * w;
          const rawTop = (-projVec.y * 0.5 + 0.5) * h;
          ferryLabelRef.current.style.display = 'inline-flex';
          ferryLabelRef.current.style.left = `${Math.max(padX, Math.min(w - padX, rawLeft))}px`;
          ferryLabelRef.current.style.top = `${Math.max(safeTop, Math.min(safeBot, rawTop))}px`;
        }
      }

      // Show 3D citizen houses & closest 25 @handle labels up to medium zoom
      const showCitizenLabels = camDist <= 265;
      citizenGroup.visible = camDist <= 295 || Boolean(highlightedCitizenRef.current);

      const visibleCandidates = [];
      for (const ca of citizenAnchorsRef.current) {
        const el = citizenPinRefs.current[ca.handle];
        if (!el) continue;
        const isHighlighted = highlightedCitizenRef.current === ca.handle;
        if (!showCitizenLabels && !isHighlighted) {
          el.style.display = 'none';
          continue;
        }
        projVec.copy(ca.pos).project(camera);
        const inView =
          projVec.z < 1 &&
          Math.abs(projVec.x) <= 1.05 &&
          Math.abs(projVec.y) <= 1.05;
        if (!inView) {
          el.style.display = 'none';
          continue;
        }
        visibleCandidates.push({
          el,
          isHighlighted,
          distSq: ca.pos.distanceToSquared(camera.position),
          left: (projVec.x * 0.5 + 0.5) * w,
          top: (-projVec.y * 0.5 + 0.5) * h,
        });
      }

      // Cap visible @handle DOM pills to closest 25 (+ highlighted) for 1000+ user performance
      visibleCandidates.sort((a, b) => {
        if (a.isHighlighted !== b.isHighlighted) return a.isHighlighted ? -1 : 1;
        return a.distSq - b.distSq;
      });
      visibleCandidates.forEach((item, i) => {
        if (i < 25 || item.isHighlighted) {
          item.el.style.display = 'inline-flex';
          item.el.style.left = `${item.left}px`;
          item.el.style.top = `${item.top}px`;
        } else {
          item.el.style.display = 'none';
        }
      });

      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const rw = Math.max(1, container.clientWidth);
      const rh = Math.max(1, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      composer?.setSize(rw, rh);
      bloomPass?.setSize(rw, rh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', stopFly);
      if (contextLostHandler && renderer?.domElement) {
        renderer.domElement.removeEventListener('webglcontextlost', contextLostHandler);
      }
      controls.dispose();
      bloomPass?.dispose?.();
      composer?.dispose?.();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    } catch (err) {
      console.error('3D Map initialization error:', err);
      onErrorRef.current?.(err?.message || 'Unable to initialize 3D WebGL map.');
      return () => {
        cancelAnimationFrame(rafId);
        controls?.dispose();
        renderer?.dispose();
      };
    }
  }, []);

  // Rebuild 3D citizen houses using InstancedMesh (3 draw calls for 1,000+ houses)
  useEffect(() => {
    const group = citizenGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      if (child.geometry) child.geometry.dispose();
      group.remove(child);
    }

    if (!citizens.length) {
      citizenAnchorsRef.current = [];
      return;
    }

    const perTalukaCount = {};
    const anchors = [];
    const citizenObstacles = [];
    const houseBodyGeo = new THREE.BoxGeometry(1.65, 1.45, 1.65);
    houseBodyGeo.translate(0, 0.725, 0);
    const houseRoofGeo = new THREE.ConeGeometry(1.38, 0.85, 4);
    houseRoofGeo.rotateY(Math.PI / 4);
    houseRoofGeo.translate(0, 1.88, 0);
    const beaconGeo = new THREE.SphereGeometry(0.28, 8, 6);
    beaconGeo.translate(0, 2.55, 0);

    const houseTex = createHouseTextures();
    const houseBodyMat = new THREE.MeshStandardMaterial({
      color: '#fff7ed',
      map: houseTex.wallMap,
      emissiveMap: houseTex.wallEmissive,
      emissive: new THREE.Color('#ffcf70'),
      emissiveIntensity: timeOfDay === 'night' ? 1.15 : timeOfDay === 'sunset' ? 0.5 : 0,
      roughness: 0.78,
    });
    const houseRoofMat = new THREE.MeshStandardMaterial({
      color: '#ec4899',
      map: houseTex.roofMap,
      emissive: '#be185d',
      emissiveIntensity: 0.3,
      roughness: 0.45,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#ffcf5a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.85,
    });

    const maxCount = citizens.length;
    const bodyInst = new THREE.InstancedMesh(houseBodyGeo, houseBodyMat, maxCount);
    const roofInst = new THREE.InstancedMesh(houseRoofGeo, houseRoofMat, maxCount);
    const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, maxCount);
    bodyInst.castShadow = true;
    roofInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const baseOccupied = sceneSystemsRef.current.landmarks?.occupiedCoords || [];
    const placedCitizenCoords = [...baseOccupied];
    let placed = 0;

    citizens.forEach((c) => {
      const taluka = PLACES.find((p) => p.id === c.taluka);
      if (!taluka) return;
      const idx = perTalukaCount[c.taluka] || 0;
      perTalukaCount[c.taluka] = idx + 1;

      const baseR =
        c.taluka === 'taluka-bhavnagar' ? 23.5 : c.taluka === 'taluka-mahuva' ? 21.5 : 13.8;
      let x = taluka.x + baseR;
      let z = taluka.z;
      for (let attempt = 0; attempt < 60; attempt++) {
        const { dx, dz } = getCitizenOffset(c.handle, idx + attempt, baseR);
        const cz = taluka.z + dz;
        const cx = Math.min(taluka.x + dx, getCoastX(cz) - 3.2);
        if (isClearForHouse(cx, cz, placedCitizenCoords, 2.3)) {
          x = cx;
          z = cz;
          break;
        }
      }
      placedCitizenCoords.push([x, z]);
      citizenObstacles.push({ x, z, r: 1.1 });
      const y = Math.max(0.4, getTerrainHeight(x, z));

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, (idx * 0.85) % (Math.PI * 2), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();

      bodyInst.setMatrixAt(placed, dummy.matrix);
      roofInst.setMatrixAt(placed, dummy.matrix);
      beaconInst.setMatrixAt(placed, dummy.matrix);
      placed++;

      anchors.push({
        handle: c.handle,
        taluka: c.taluka,
        pos: new THREE.Vector3(x, y + 2.5, z),
      });
    });

    bodyInst.count = placed;
    roofInst.count = placed;
    beaconInst.count = placed;
    group.add(bodyInst, roofInst, beaconInst);
    citizenAnchorsRef.current = anchors;
    sceneSystemsRef.current.driveSystem?.setDynamicObstacles(citizenObstacles);
  }, [citizens]);

  // Apply Day / Sunset / Night atmosphere
  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (!sys.scene) return;
    if (sys.scene) {
      // Also update citizen house window glow if present
      citizenGroupRef.current?.children.forEach((child) => {
        if (child.material?.emissiveMap) {
          child.material.emissiveIntensity =
            timeOfDay === 'night' ? 1.15 : timeOfDay === 'sunset' ? 0.5 : 0;
        }
      });
    }
    sys.terrain.setAtmosphere(timeOfDay);
    sys.landmarks.setTimeOfDay(timeOfDay);
    sys.roadsAndNature?.setTimeOfDay?.(timeOfDay);
    sys.helicopter?.setNightMode(timeOfDay === 'night');
    if (sys.bloomPass) {
      sys.bloomPass.strength = timeOfDay === 'night' ? 0.72 : timeOfDay === 'sunset' ? 0.46 : 0.28;
      sys.bloomPass.threshold = timeOfDay === 'night' ? 0.80 : timeOfDay === 'sunset' ? 0.85 : 0.90;
    }

    if (timeOfDay === 'night') {
      sys.scene.fog.color.set('#13243b');
      sys.renderer.setClearColor('#13243b', 1);
      sys.hemi.color.set('#6088bd');
      sys.hemi.groundColor.set('#222a3d');
      sys.hemi.intensity = 0.92;
      sys.sun.color.set('#bfdbfe');
      sys.sun.intensity = 1.05;
      sys.renderer.toneMappingExposure = 1.15;
    } else if (timeOfDay === 'sunset') {
      sys.scene.fog.color.set('#d98a6c');
      sys.renderer.setClearColor('#d98a6c', 1);
      sys.hemi.color.set('#ffd2a6');
      sys.hemi.groundColor.set('#6b483b');
      sys.hemi.intensity = 0.95;
      sys.sun.color.set('#ff9955');
      sys.sun.intensity = 2.0;
      sys.renderer.toneMappingExposure = 1.02;
    } else {
      sys.scene.fog.color.set('#9dc3d8');
      sys.renderer.setClearColor('#9dc3d8', 1);
      sys.hemi.color.set('#dff2ff');
      sys.hemi.groundColor.set('#7b6d52');
      sys.hemi.intensity = 1.05;
      sys.sun.color.set('#fff2d6');
      sys.sun.intensity = 2.1;
      sys.renderer.toneMappingExposure = 1.05;
    }
  }, [timeOfDay]);

  // Start / Stop 3D Helicopter full-district tour
  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (!sys.helicopter) return;
    if (heliActive) {
      sys.helicopter.startDistrictTour();
    } else {
      sys.helicopter.stop();
    }
  }, [heliActive]);

  // Start / Stop 3D Drive Mode (Car / Bike) + Keyboard WASD/Arrows
  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (!sys.driveSystem) return;
    if (driveInputRef) {
      driveInputRef.current = {
        setInput: (k, v) => sys.driveSystem.setInput(k, v),
        setJoystick: (x, y) => sys.driveSystem.setJoystick(x, y),
        enterNearest: () => sys.driveSystem.enterNearestVehicle(),
      };
    }
    if (!driveActive) {
      sys.driveSystem.stop();
      if (wasDriveActiveRef.current) {
        wasDriveActiveRef.current = false;
        const fs = flyStateRef.current;
        if (fs.camera && fs.controls) {
          fs.startPos.copy(fs.camera.position);
          fs.startTarget.copy(fs.controls.target);
          fs.endPos.set(...OVERVIEW_CAMERA.pos);
          fs.endTarget.set(...OVERVIEW_CAMERA.target);
          fs.progress = 0;
          fs.active = true;
        }
      }
      return;
    }

    wasDriveActiveRef.current = true;
    const startPlace = PLACES.find((p) => p.id === selectedIdRef.current && p.id !== 'nishkalank-mahadev');
    const refX = startPlace ? startPlace.x : 115;
    const refZ = startPlace ? startPlace.z : -42;
    const roadPt = getNearestRoadPoint(refX, refZ);
    const sx = roadPt.x;
    const sz = roadPt.z;
    const syaw = roadPt.yaw;
    sys.driveSystem.start(driveVehicle, sx, sz, syaw, sys.camera, sys.controls);

    const keyMap = {
      KeyW: 'forward',
      ArrowUp: 'forward',
      KeyS: 'backward',
      ArrowDown: 'backward',
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
      ShiftLeft: 'sprint',
      ShiftRight: 'sprint',
      Space: 'jump',
    };
    const onDown = (e) => {
      if (e.code === 'KeyF' || e.code === 'KeyE') {
        if (driveVehicleRef.current === 'person') {
          const entered = sys.driveSystem.enterNearestVehicle();
          if (entered) {
            e.preventDefault();
            onVehicleChangeRef.current?.(entered);
            return;
          }
        }
        if (e.code === 'KeyF' && driveVehicleRef.current !== 'person') {
          e.preventDefault();
          onVehicleChangeRef.current?.('person');
          return;
        }
      }
      if (keyMap[e.code]) {
        e.preventDefault();
        sys.driveSystem.setInput(keyMap[e.code], true);
      }
    };
    const onUp = (e) => {
      if (keyMap[e.code]) {
        sys.driveSystem.setInput(keyMap[e.code], false);
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [driveActive]);

  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (sys.driveSystem && driveActive) {
      sys.driveSystem.setVehicle(driveVehicle, sys.camera, sys.controls);
      sys.driveSystem.setFirstPerson(firstPerson);
    }
  }, [driveVehicle, firstPerson, driveActive]);

  // Nishkalank Mahadev Darshan auto-walk, tide lock, offerings & exit walk
  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (!sys.landmarks) return;
    sys.landmarks.setDarshanActive(darshanActive);
    sys.terrain?.setTideLocked(darshanActive);
    if (!darshanActive && sys.driveSystem) {
      sys.driveSystem.stopDarshanWalk();
    }
  }, [darshanActive]);

  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (!darshanWalkTrigger || !sys.driveSystem) return;
    sys.driveSystem.startDarshanWalk(() => {
      onDarshanArriveRef.current?.();
    });
  }, [darshanWalkTrigger]);

  useEffect(() => {
    const sys = sceneSystemsRef.current;
    if (!darshanExitTrigger || !sys.driveSystem) return;
    sys.driveSystem.startDarshanExit(() => {
      onDarshanExitDoneRef.current?.();
    });
  }, [darshanExitTrigger]);

  useEffect(() => {
    if (garlandBurst > 0) sceneSystemsRef.current.landmarks?.offerGarland();
  }, [garlandBurst]);

  useEffect(() => {
    if (biliBurst > 0) sceneSystemsRef.current.landmarks?.offerBilipatra();
  }, [biliBurst]);

  useEffect(() => {
    if (petalBurst > 0) {
      sceneSystemsRef.current.landmarks?.triggerPetalShower();
    }
  }, [petalBurst]);

  // Trigger camera fly-to whenever selectedId, highlightedCitizen, or flyCounter changes
  useEffect(() => {
    const fs = flyStateRef.current;
    if (!fs.camera || !fs.controls) return;

    fs.startPos.copy(fs.camera.position);
    fs.startTarget.copy(fs.controls.target);

    const citizenAnchor = highlightedCitizen
      ? citizenAnchorsRef.current.find((ca) => ca.handle === highlightedCitizen)
      : null;

    if (citizenAnchor) {
      fs.endTarget.set(citizenAnchor.pos.x, citizenAnchor.pos.y - 1.2, citizenAnchor.pos.z);
      fs.endPos.set(citizenAnchor.pos.x + 14, citizenAnchor.pos.y + 13, citizenAnchor.pos.z + 16);
    } else if (!selectedId) {
      fs.endPos.set(...OVERVIEW_CAMERA.pos);
      fs.endTarget.set(...OVERVIEW_CAMERA.target);
    } else {
      const place = PLACES.find((p) => p.id === selectedId);
      if (!place) return;
      const groundY = Math.max(0.5, getTerrainHeight(place.x, place.z));
      const [ox, oy, oz] = place.camOffset;
      fs.endTarget.set(place.x, groundY + 2, place.z);
      fs.endPos.set(place.x + ox, groundY + oy, place.z + oz);
    }

    fs.progress = 0;
    fs.active = true;
  }, [selectedId, highlightedCitizen, flyCounter]);

  return (
    <>
      <div ref={mountRef} className="webgl-mount" />
      <div className="pins-layer">
        {NEIGHBOR_DISTRICTS.map((n) => (
          <div
            key={n.id}
            ref={(el) => {
              if (el) pinRefs.current[n.id] = el;
            }}
            className={`context-label ${n.kind}`}
          >
            {n.kind === 'sea' ? '🌊 ' : ''}
            {n[lang]}
          </div>
        ))}
        <div
          ref={ferryLabelRef}
          className="context-label sea"
          style={{ pointerEvents: 'none' }}
        >
          ⛴️ {lang === 'gu' ? 'રો-રો ફેરી' : 'Ro-Ro Ferry'}
        </div>
        {PLACES.map((place) => (
          <button
            key={place.id}
            ref={(el) => {
              if (el) pinRefs.current[place.id] = el;
            }}
            type="button"
            className={`pin-btn ${place.kind} ${selectedId === place.id ? 'active' : ''}`}
            onClick={() => onSelectPlace(place.id)}
          >
            <span>{place.icon}</span>
            <span>{place[lang].name}</span>
          </button>
        ))}
        {citizens.map((c) => (
          <button
            key={c.handle}
            ref={(el) => {
              if (el) citizenPinRefs.current[c.handle] = el;
            }}
            type="button"
            className={`citizen-pin ${highlightedCitizen === c.handle ? 'active' : ''}`}
            onClick={() => onSelectCitizen?.(c)}
          >
            <span>🏠</span>
            <span>{c.handle}</span>
          </button>
        ))}
      </div>
    </>
  );
}
