import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { CONFIG } from '../core/config.js';

// ============================================================================
// Model GLB bot (Quaternius "RobotExpressive", CC0, via three.js examples).
// ============================================================================

export const ROBO_MODEL_URL = '/models/robot.glb';

const PALETTE = {
  blue: { main: 0x38bdf8, armor: 0x8aa6cc, glow: 0x0284c7 },
  // Bot musuh: magenta/violet neon untuk arena retro.
  red: { main: 0xff4fa3, armor: 0x8b7bd8, glow: 0xd946ef },
};

export async function loadRobotAsset(onProgress) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(ROBO_MODEL_URL, (ev) => {
    if (onProgress && ev.total) onProgress(Math.min(1, ev.loaded / ev.total));
  });

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = CONFIG.bot.height / Math.max(0.001, size.y);

  // Perbesar bounding sphere sedikit agar frustum culling tetap akurat saat animasi.
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    obj.geometry.computeBoundingSphere();
    if (obj.geometry.boundingSphere) obj.geometry.boundingSphere.radius *= 1.6;
  });

  return {
    scene: gltf.scene,
    clips: gltf.animations || [],
    height: size.y,
    minY: box.min.y,
    scale,
  };
}

const _matsByTeam = { blue: new WeakMap(), red: new WeakMap() };

/**
 * Buat instance bot dari asset GLB (skeleton & material di-clone per bot).
 * @returns {{root: THREE.Group, mixer: THREE.AnimationMixer, actions: Object, play: Function, materials: Array}}
 */
export function createRobotInstance(asset, team) {
  const root = new THREE.Group();
  const model = cloneSkeleton(asset.scene);
  model.scale.setScalar(asset.scale);
  model.position.y = -asset.minY * asset.scale;

  const palette = PALETTE[team] || PALETTE.blue;
  const matCache = _matsByTeam[team] || _matsByTeam.blue;
  const materials = [];

  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = true;
    // castShadow tidak diaktifkan di renderer (hemat performa HP)
    const origin = obj.material;
    if (!origin) return;
    let mat = matCache.get(origin);
    if (!mat) {
      mat = origin.clone();
      mat.metalness = 0.05;
      mat.roughness = 0.82;
      const lower = (mat.name || '').toLowerCase();
      if (lower.includes('main')) {
        mat.color.setHex(palette.main);
        if (mat.emissive) {
          mat.emissive.setHex(palette.glow);
          mat.emissiveIntensity = 0.28;
        }
      } else if (lower.includes('grey') || lower.includes('gray')) {
        mat.color.setHex(palette.armor);
      } else {
        mat.color.setHex(0x1e293b);
      }
      matCache.set(origin, mat);
    }
    obj.material = mat;
    if (!materials.includes(mat)) materials.push(mat);
  });

  root.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of asset.clips) {
    actions[clip.name] = mixer.clipAction(clip);
  }

  let current = null;
  function play(name, opts = {}) {
    const { loop = true, clamp = false, fade = 0.14, timeScale = 1, force = false } = opts;
    if (current === name && !force) return;
    const next = actions[name];
    if (!next) return;
    if (current && actions[current]) actions[current].fadeOut(fade);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = clamp;
    next.timeScale = timeScale;
    next.fadeIn(fade).play();
    current = name;
  }

  function stopAll() {
    if (current && actions[current]) actions[current].fadeOut(0.08);
    current = null;
  }

  return { root, model, mixer, actions, play, stopAll, materials };
}
