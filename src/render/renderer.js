import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createRenderer(container, { onContextLost, onContextRestored } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1e6);
  camera.position.set(80, 50, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  controls.enableDamping = !(reducedMotionQuery && reducedMotionQuery.matches);
  controls.screenSpacePanning = true;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const ambient = new THREE.AmbientLight();
  ambient.intensity = 0.65;
  scene.add(ambient);
  const sun = new THREE.DirectionalLight();
  sun.intensity = 2.2;
  sun.position.set(100, 30, 20);
  scene.add(sun);

  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  resize();

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (onContextLost) onContextLost();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    resize();
    if (onContextRestored) onContextRestored();
  });

  function setReducedMotion(reduced) {
    controls.enableDamping = !reduced;
  }

  function setCameraMode(isClassic, radius = 24) {
    const dist = Math.max(55, radius * 3.2);
    controls.target.set(0, 0, 0);
    if (isClassic) {
      camera.position.set(0, 0, dist);
      camera.up.set(0, 1, 0);
      controls.enableRotate = false;
      controls.enablePan = true;
      controls.enableZoom = true;
      controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    } else {
      camera.position.set(dist * 0.9, dist * 0.55, dist * 0.9);
      camera.up.set(0, 1, 0);
      controls.enableRotate = true;
      controls.enablePan = true;
      controls.enableZoom = true;
      controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    }
    controls.update();
  }

  function applyPalette(p) {
    scene.background.setRGB(p.canvas[0], p.canvas[1], p.canvas[2]);
    ambient.color.setRGB(p.sceneAmbient[0], p.sceneAmbient[1], p.sceneAmbient[2]);
    ambient.intensity = p.isLight ? 0.95 : 0.65;
    sun.color.setRGB(p.sceneSun[0], p.sceneSun[1], p.sceneSun[2]);
  }
  return {
    renderer,
    scene,
    camera,
    controls,
    applyPalette,
    setCameraMode,
    setReducedMotion,
    resize,
  };
}
