import * as THREE from 'three';
import { createAlbinaBody } from './drawAlbina';
import { createAlbinaHead } from './albinaHead';
import type { AlbinaPose } from './albinaPoses';

export type AlbinaScene = {
  render(pose: AlbinaPose, x: number, y: number, direction: number, unit: number, width: number, height: number): void;
  dispose(): void;
};

export function createAlbinaScene(canvas: HTMLCanvasElement): AlbinaScene {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 0, -1, .1, 1000);
  camera.position.set(0, 0, 500);
  camera.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  scene.add(new THREE.HemisphereLight(0xfffaf5, 0xffe9dc, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.65);
  key.position.set(-4, 8, 7);
  scene.add(key);

  const character = new THREE.Group();
  scene.add(character);
  const body = createAlbinaBody(character);
  const head = createAlbinaHead(character);
  let disposed = false;
  let lastBitmapWidth = 0;
  let lastBitmapHeight = 0;

  function render(pose: AlbinaPose, x: number, y: number, direction: number, unit: number, width: number, height: number) {
    if (disposed || !width || !height || !unit) return;
    const left = -24 / unit;
    const right = (width + 24) / unit;
    const bottom = -height / unit;
    camera.left = left;
    camera.right = right;
    camera.top = 0;
    camera.bottom = bottom;
    camera.updateProjectionMatrix();

    const bitmapWidth = canvas.width;
    const bitmapHeight = canvas.height;
    if (bitmapWidth !== lastBitmapWidth || bitmapHeight !== lastBitmapHeight) {
      renderer.setSize(bitmapWidth, bitmapHeight, false);
      lastBitmapWidth = bitmapWidth;
      lastBitmapHeight = bitmapHeight;
    }
    character.position.set(x, -y, 0);
    character.scale.set(direction, -1, 1);
    body.update(pose);
    head.update(pose);
    renderer.render(scene, camera);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach(collectMaterial);
      else if (material) collectMaterial(material);
    });
    for (const texture of textures) texture.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    const gl = renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    renderer.dispose();
    function collectMaterial(material: THREE.Material) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  }
  return { render, dispose };
}
