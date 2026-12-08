import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(devicePixelRatio);
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1e6);
  camera.position.set(80, 50, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  const ambient = new THREE.AmbientLight();
  ambient.intensity = 0.65;
  scene.add(ambient);
  const sun = new THREE.DirectionalLight();
  sun.intensity = 2.2;
  sun.position.set(100, 30, 20);
  scene.add(sun);
  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();
  function applyPalette(p) {
    scene.background.setRGB(p.canvas[0], p.canvas[1], p.canvas[2]);
    ambient.color.setRGB(p.sceneAmbient[0], p.sceneAmbient[1], p.sceneAmbient[2]);
    ambient.intensity = p.isLight ? 0.95 : 0.65;
    sun.color.setRGB(p.sceneSun[0], p.sceneSun[1], p.sceneSun[2]);
  }
  return { renderer, scene, camera, controls, applyPalette };
}
