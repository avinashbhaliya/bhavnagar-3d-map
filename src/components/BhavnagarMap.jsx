import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createTerrain, getTerrainHeight } from '../scene/terrain.js';
import { createLandmarks } from '../scene/landmarks.js';
import { createRoadsAndNature } from '../scene/roadsAndNature.js';
import { OVERVIEW_CAMERA, PLACES, NEIGHBOR_DISTRICTS } from '../data/bhavnagarData.js';

export default function BhavnagarMap({
  lang,
  selectedId,
  flyCounter,
  onSelectPlace,
}) {
  const mountRef = useRef(null);
  const pinRefs = useRef({});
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
    scene.fog = new THREE.FogExp2('#9dc3d8', 0.0012);

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / container.clientHeight,
      0.5,
      2400
    );
    camera.position.set(...OVERVIEW_CAMERA.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 16;
    controls.maxDistance = 560;
    controls.update();

    // Cancel automatic camera fly-to if user grabs the controls
    const stopFly = () => {
      flyStateRef.current.active = false;
    };
    controls.addEventListener('start', stopFly);

    // Lighting
    const hemi = new THREE.HemisphereLight('#dff2ff', '#7b6d52', 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2d6', 2.1);
    sun.position.set(180, 240, 130);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 650;
    const d = 240;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const terrain = createTerrain(scene);
    createLandmarks(scene);
    const roadsAndNature = createRoadsAndNature(scene);

    // Precompute world anchor points for each place's 3D pin + neighbor context labels
    const placeAnchors = [
      ...PLACES.map((p) => {
        const groundY = Math.max(0.5, getTerrainHeight(p.x, p.z));
        const pinHeight = p.kind === 'landmark' ? 9.5 : 5.5;
        return {
          id: p.id,
          pos: new THREE.Vector3(p.x, groundY + pinHeight, p.z),
        };
      }),
      ...NEIGHBOR_DISTRICTS.map((n) => {
        const groundY = n.kind === 'sea' ? 0.5 : Math.max(1, getTerrainHeight(n.x, n.z));
        return {
          id: n.id,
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

      controls.update();
      terrain.update(elapsed, camera.position);
      roadsAndNature.update(elapsed);
      renderer.render(scene, camera);

      // Project 3D pins to 2D screen coordinates
      const w = container.clientWidth;
      const h = container.clientHeight;
      for (const anchor of placeAnchors) {
        const el = pinRefs.current[anchor.id];
        if (!el) continue;
        projVec.copy(anchor.pos).project(camera);
        const visible =
          projVec.z < 1 &&
          Math.abs(projVec.x) <= 1.05 &&
          Math.abs(projVec.y) <= 1.05;
        if (!visible) {
          el.style.display = 'none';
        } else {
          el.style.display = 'inline-flex';
          el.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
          el.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
        }
      }

      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', stopFly);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Trigger camera fly-to whenever selectedId or flyCounter changes
  useEffect(() => {
    const fs = flyStateRef.current;
    if (!fs.camera || !fs.controls) return;

    fs.startPos.copy(fs.camera.position);
    fs.startTarget.copy(fs.controls.target);

    if (!selectedId) {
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
  }, [selectedId, flyCounter]);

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
      </div>
    </>
  );
}
