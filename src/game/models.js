import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { CONFIG } from '../core/config.js';

// ============================================================================
// Variasi karakter humanoid low-poly CC0; satu rig 22-bone dan animasi kompatibel.
// ============================================================================

export const CHARACTER_VARIANTS = [
  { id: 'astronaut', url: '/models/astronaut.glb' },
  { id: 'pirate', url: '/models/pirate.glb' },
  { id: 'hero', url: '/models/hero.glb' },
];

const PALETTE = {
  // Tim pemain / sekutu (TIM): teal-biru tenang.
  blue: { main: 0x5eead4, armor: 0x64748b, glow: 0x0e7490 },
  // Bot musuh: magenta/violet, tetap menonjol di arena yang lebih gelap.
  red: { main: 0xff4fa3, armor: 0x8b7bd8, glow: 0xd946ef },
};

export async function loadRobotAsset(url, onProgress) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url, (ev) => {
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

/** Ganti hanya aksen kecil faksi; warna asli tiap karakter CC0 tetap utuh. */
export function setRobotTeam(robot, team) {
  if (!robot) return;
  robot.team = team;
  robot.factionAccent.material.color.setHex((PALETTE[team] || PALETTE.blue).main);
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

  const palette = PALETTE[team] || PALETTE.red;
  const factionAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.13, 0.12),
    new THREE.MeshBasicMaterial({ color: palette.main, toneMapped: false })
  );
  factionAccent.position.set(0, 1.18, 0.28);
  factionAccent.rotation.x = -0.08;
  factionAccent.name = 'FactionAccent';
  root.add(factionAccent);

  model.traverse((obj) => {
    if (obj.isMesh) obj.frustumCulled = true;
  });

  root.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const priorities = {};
  for (const clip of asset.clips) {
    const normalized = clip.name.toLowerCase();
    const aliases = normalized === 'idle' ? [['Idle', 2]]
      : ['run', 'running'].includes(normalized) ? [['Running', 3]]
      : normalized === 'walk' ? [['Running', 1]]
      : normalized === 'jump' ? [['Jump', 2]]
      : normalized === 'fall' ? [['Jump', 1]]
      : normalized === 'death' ? [['Death', 2]]
      : [[clip.name, 1]];
    for (const [alias, priority] of aliases) {
      if ((priorities[alias] || 0) < priority) {
        actions[alias] = mixer.clipAction(clip);
        priorities[alias] = priority;
      }
    }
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

  return { root, model, mixer, actions, play, stopAll, team, factionAccent };
}
