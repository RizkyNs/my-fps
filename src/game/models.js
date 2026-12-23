import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { CONFIG } from '../core/config.js';

// ============================================================================
// Model GLB bot (Quaternius "RobotExpressive", CC0, via three.js examples).
// ============================================================================

export const ROBO_MODEL_URL = '/models/robot.glb';

const PALETTE = {
  // Tim pemain / sekutu (TIM): teal-biru tenang.
  blue: { main: 0x5eead4, armor: 0x64748b, glow: 0x0e7490 },
  // Bot musuh: magenta/violet, tetap menonjol di arena yang lebih gelap.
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

/** Material per tim di-cache: satu material dipakai bersama semua bot tim yang sama. */
function teamMaterial(origin, team) {
  const palette = PALETTE[team] || PALETTE.blue;
  const cache = _matsByTeam[team] || _matsByTeam.blue;
  let mat = cache.get(origin);
  if (mat) return mat;

  mat = origin.clone();
  mat.metalness = 0.05;
  mat.roughness = 0.82;
  const lower = (mat.name || '').toLowerCase();
  if (lower.includes('main')) {
    mat.color.setHex(palette.main);
    if (mat.emissive) {
      mat.emissive.setHex(palette.glow);
      mat.emissiveIntensity = 0.22;
    }
  } else if (lower.includes('grey') || lower.includes('gray')) {
    mat.color.setHex(palette.armor);
  } else {
    mat.color.setHex(0x1e293b);
  }
  cache.set(origin, mat);
  return mat;
}

/** Ganti warna bot sesuai tim tanpa membuat ulang model. */
export function setRobotTeam(robot, team) {
  if (!robot || robot.team === team) return;
  robot.team = team;
  let i = 0;
  robot.root.traverse((obj) => {
    if (!obj.isMesh) return;
    const origin = robot.originMaterials[i++];
    if (origin) obj.material = teamMaterial(origin, team);
  });
}

/**
 * Buat instance bot dari asset GLB (skeleton di-clone per bot, material dibagi per tim).
 * @returns {{root: THREE.Group, mixer: THREE.AnimationMixer, actions: Object, play: Function}}
 */
export function createRobotInstance(asset, team) {
  const root = new THREE.Group();
  const model = cloneSkeleton(asset.scene);
  model.scale.setScalar(asset.scale);
  model.position.y = -asset.minY * asset.scale;

  // Urutan traverse konsisten antara asset asli & hasil clone → simpan material asli.
  const originMaterials = [];
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = true;
    const origin = obj.material;
    if (!origin) return;
    originMaterials.push(origin);
    obj.material = teamMaterial(origin, team);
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

  return { root, model, mixer, actions, play, stopAll, team, originMaterials };
}
