import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/press-start-2p/400.css';
import './styles.css';

import * as THREE from 'three';
import { storage } from './core/storage.js';
import { AudioManager } from './core/audio.js';
import { Input } from './core/input.js';
import { enterFullscreen, toggleFullscreen } from './core/fullscreen.js';
import { applyLayout, getLayout } from './core/controlsLayout.js';
import { World } from './game/world.js';
import { NavGrid } from './ai/navigation.js';
import { Effects } from './game/effects.js';
import { Viewmodel } from './game/viewmodel.js';
import { CHARACTER_VARIANTS, loadRobotAsset } from './game/models.js';
import { Game } from './game/Game.js';
import { UI } from './ui/ui.js';
import { LayoutEditor } from './ui/layoutEditor.js';

let game = null;
let input = null;
let layoutEditor = null;

function updateOrientation() {
  if (!input) return;
  const portrait = window.innerHeight > window.innerWidth;
  document.body.classList.toggle('is-portrait', !!input.isTouch && portrait);
}

async function boot() {
  const settings = storage.loadSettings();
  const audio = new AudioManager(settings);

  // --- renderer (antialias hanya untuk kualitas Tinggi; Auto/Hemat tanpa MSAA) ---
  const renderer = new THREE.WebGLRenderer({
    antialias: settings.quality === 'high',
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.domElement.style.touchAction = 'none';
  document.getElementById('game-root').appendChild(renderer.domElement);

  // --- scene ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e0d16);
  scene.fog = new THREE.Fog(0x0e0d16, 45, 130);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / Math.max(1, window.innerHeight), 0.08, 260);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const world = new World(scene);
  const nav = new NavGrid(world);
  const effects = new Effects(scene);
  const viewmodel = new Viewmodel(camera);

  // --- UI ---
  const ui = new UI({
    audio,
    settings,
    onSettingsChange: (s) => {
      storage.saveSettings(s);
      audio.apply(s);
      if (game) game.onSettingsChanged();
    },
    handlers: {
      onModeChange: (mode) => {
        if (game?.state === 'menu') game.previewMode(mode);
      },
      onPlay: (mode) => {
        enterFullscreen();
        audio.unlock();
        game.startMatch(mode || 'ffa');
      },
      onPause: () => game.pauseGame(),
      onResume: () => game.resumeGame(),
      onQuit: () => game.toMenu(),
      onRematch: () => {
        audio.unlock();
        game.startMatch(game.matchMode);
      },
      onMenu: () => game.toMenu(),
      onToggleFullscreen: () => {
        audio.unlock();
        toggleFullscreen();
      },
      onOpenLayout: () => {
        ui.enterLayoutEditor();
        layoutEditor?.open();
      },
    },
  });

  // --- input ---
  input = new Input({
    canvas: renderer.domElement,
    onPointerLockLost: () => {
      if (game) game.handlePointerLockLost();
    },
  });
  input.setPauseHandler(() => game?.pauseGame());
  applyLayout(getLayout());
  updateOrientation();

  // --- layout editor ---
  layoutEditor = new LayoutEditor({
    audio,
    notify: (msg) => ui.toast(msg),
    onClose: () => {
      ui.exitLayoutEditor();
    },
  });

  // --- loading model ---
  ui.setLoading(0.08, 'Menyiapkan arena…');
  let assets;
  try {
    let completed = 0;
    assets = await Promise.all(CHARACTER_VARIANTS.map(({ url }) => loadRobotAsset(url, (p) => {
      const overall = (completed + p) / CHARACTER_VARIANTS.length;
      ui.setLoading(0.1 + overall * 0.8, `Memuat karakter… ${Math.round(overall * 100)}%`);
    }).then((asset) => {
      completed++;
      return asset;
    })));
  } catch (err) {
    console.error('Gagal memuat model karakter:', err);
    ui.setLoading(1, 'Gagal memuat model karakter. Muat ulang halaman.');
    return;
  }
  ui.setLoading(0.95, 'Menyiapkan arena…');

  game = new Game({
    renderer, scene, camera, world, nav, asset: assets, input, audio, ui, settings, effects, viewmodel,
  });

  window.addEventListener('resize', () => {
    updateOrientation();
    applyLayout(getLayout());
    if (game) {
      game.resize();
      if (input.isTouch && document.body.classList.contains('is-portrait') && game.state === 'playing') {
        game.pauseGame();
      }
    }
  });
  window.addEventListener('orientationchange', () => setTimeout(() => window.dispatchEvent(new Event('resize')), 120));

  document.addEventListener('visibilitychange', () => {
    if (game) game.handleVisibility();
  });

  // Debug hook untuk pengujian.
  window.__MYFPS = { get game() { return game; }, ui, audio, input, settings, layoutEditor };

  ui.setLoading(1, 'Siap!');
  game.start();
  game.resize();
  game.toMenu();
}

boot().catch((err) => {
  console.error(err);
  const el = document.getElementById('loading-text');
  if (el) el.textContent = 'Terjadi kesalahan saat memuat game.';
});
