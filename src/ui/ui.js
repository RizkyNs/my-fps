import { Minimap } from './minimap.js';

// ============================================================================
// UI — layar (loading, menu, modal, pause, hasil), HUD Skor Attack, FPS meter.
// ============================================================================

const $ = (id) => document.getElementById(id);

export class UI {
  constructor({ audio, settings, onSettingsChange, handlers }) {
    this.audio = audio;
    this.settings = settings;
    this.onSettingsChange = onSettingsChange || (() => {});
    this.handlers = handlers || {};

    this.app = $('app');
    this.hud = $('hud');
    this.screens = {
      loading: $('screen-loading'),
      menu: $('screen-menu'),
      pause: $('screen-pause'),
      settings: $('screen-settings'),
      results: $('screen-results'),
    };
    this.modals = {
      howto: $('screen-howto'),
    };

    this.hitmarkerTimer = null;
    this.feedbackTimer = null;
    this.crosshairTimer = null;
    this.vignetteTimer = null;
    this.minimap = null;
    this._c = {};
    this.selectedMode = 'ffa';
    this.settingsReturnScreen = 'menu';

    this._bind();
    this.setMode('ffa');
    this.syncSettings();
    this.refreshMuteUI();
    this.refreshFullscreenUI();
  }

  // -------------------------------------------------------------------------
  // Binding
  // -------------------------------------------------------------------------
  _bind() {
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.addEventListener('click', (e) => { this.audio.unlock(); this.audio.ui(); fn(e); });
    };

    click('btn-play', () => this.handlers.onPlay?.(this.selectedMode || 'ffa'));
    click('btn-howto', () => this.openModal('howto'));
    click('btn-settings', () => this.openModal('settings'));
    click('btn-pause', () => this.handlers.onPause?.());
    click('btn-resume', () => this.handlers.onResume?.());
    click('btn-quit', () => this.handlers.onQuit?.());
    click('btn-pause-settings', () => this.openModal('settings'));
    click('btn-rematch', () => this.handlers.onRematch?.());
    click('btn-menu', () => this.handlers.onMenu?.());
    click('btn-open-layout', () => this.handlers.onOpenLayout?.());

    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (this.screens.settings?.classList.contains('active')) {
        e.preventDefault();
        this.closeModal('settings');
      } else if (this.modals.howto?.classList.contains('active')) {
        this.closeModal('howto');
      }
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        this.closeModal(btn.dataset.close);
      });
    });

    document.querySelectorAll('#mode-seg button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        this.setMode(btn.dataset.mode);
      });
    });

    document.querySelectorAll('#difficulty-seg button, #difficulty-seg-2 button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        this.updateSetting('difficulty', btn.dataset.difficulty);
      });
    });

    document.querySelectorAll('#quality-seg button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        this.updateSetting('quality', btn.dataset.quality);
      });
    });

    const sens = $('set-sensitivity');
    const sensOut = $('set-sensitivity-out');
    sens.addEventListener('input', () => {
      const v = parseFloat(sens.value);
      sensOut.textContent = v.toFixed(1) + '×';
      this.updateSetting('sensitivity', v);
    });

    const vol = $('set-volume');
    const volOut = $('set-volume-out');
    vol.addEventListener('input', () => {
      const v = parseInt(vol.value, 10);
      volOut.textContent = String(v);
      this.updateSetting('volume', v);
    });

    $('set-haptics').addEventListener('change', (e) => this.updateSetting('haptics', e.target.checked));
    $('set-showfps').addEventListener('change', (e) => this.updateSetting('showFps', e.target.checked));

    $('btn-mute').addEventListener('click', () => {
      this.audio.unlock();
      this.settings.muted = !this.settings.muted;
      this.audio.setMuted(this.settings.muted);
      this.refreshMuteUI();
      this.onSettingsChange(this.settings);
    });

    $('btn-fullscreen').addEventListener('click', () => {
      this.audio.unlock();
      this.handlers.onToggleFullscreen?.();
    });
    const fsHandler = () => this.refreshFullscreenUI();
    document.addEventListener('fullscreenchange', fsHandler);
    document.addEventListener('webkitfullscreenchange', fsHandler);
  }

  // -------------------------------------------------------------------------
  // Mode (FFA / TIM)
  // -------------------------------------------------------------------------
  setMode(mode) {
    this.selectedMode = mode === 'team' ? 'team' : 'ffa';
    document.querySelectorAll('#mode-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.selectedMode);
    });
    const tag = $('mode-tag');
    if (tag) {
      tag.textContent = this.selectedMode === 'team' ? 'TIM 3v3' : 'FFA';
      tag.dataset.mode = this.selectedMode;
    }
    const hint = $('play-hint');
    if (hint) {
      hint.textContent = this.selectedMode === 'team'
        ? 'TIDAL WORKS · kamu + 2 sekutu vs 3 bot · 2 menit'
        : 'BREAKWATER PORT · kamu vs 5 bot · 90 detik';
    }
    this.handlers.onModeChange?.(this.selectedMode);
  }

  setModeTag(text) {
    const tag = $('mode-tag');
    if (tag) tag.textContent = text;
    const el = $('team-score');
    const legend = $('team-legend');
    const isTeam = text.startsWith('TIM');
    if (el) {
      el.classList.toggle('hidden', !isTeam);
      this._c.team = null;
    }
    legend?.classList.toggle('hidden', !isTeam);
  }

  setTeamScore(blue, red) {
    const el = $('team-score');
    if (!el) return;
    el.classList.remove('hidden');
    const key = blue + '|' + red;
    if (this._c.team === key) return;
    this._c.team = key;
    $('team-blue').textContent = String(blue);
    $('team-red').textContent = String(red);
  }

  updateSetting(key, value) {
    this.settings[key] = value;
    this.audio.apply(this.settings);
    this.syncSettings();
    this.onSettingsChange(this.settings);
  }

  syncSettings() {
    const s = this.settings;
    const sens = $('set-sensitivity');
    const vol = $('set-volume');
    if (sens) { sens.value = s.sensitivity; $('set-sensitivity-out').textContent = Number(s.sensitivity).toFixed(1) + '×'; }
    if (vol) { vol.value = s.volume; $('set-volume-out').textContent = String(s.volume); }
    const hap = $('set-haptics');
    if (hap) hap.checked = !!s.haptics;
    const fps = $('set-showfps');
    if (fps) fps.checked = !!s.showFps;
    document.querySelectorAll('#difficulty-seg button, #difficulty-seg-2 button').forEach((b) => {
      b.classList.toggle('active', b.dataset.difficulty === s.difficulty);
    });
    document.querySelectorAll('#quality-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.quality === s.quality);
    });
  }

  refreshMuteUI() {
    document.body.classList.toggle('muted', !!this.settings.muted);
    $('btn-mute').title = this.settings.muted ? 'Nyalakan suara' : 'Matikan suara';
  }

  refreshFullscreenUI() {
    const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.body.classList.toggle('fs-active', fs);
    $('btn-fullscreen').title = fs ? 'Keluar layar penuh' : 'Layar penuh';
  }

  // -------------------------------------------------------------------------
  // Screens & modals
  // -------------------------------------------------------------------------
  setState(state) {
    this.app.dataset.state = state;
    const showHud = ['countdown', 'playing', 'paused'].includes(state);
    this.hud.classList.toggle('hidden', !showHud);
  }

  setScreen(name) {
    for (const [key, el] of Object.entries(this.screens)) {
      el.classList.toggle('active', key === name);
    }
    if (name !== 'settings') this.settingsReturnScreen = name === 'pause' ? 'pause' : 'menu';
  }

  openModal(name) {
    if (name === 'settings') {
      this.settingsReturnScreen = this.app.dataset.state === 'paused' ? 'pause' : 'menu';
      this._previousSettingsFocus = document.activeElement;
      this.setScreen('settings');
      document.querySelector('#screen-settings .modal-close')?.focus({ preventScroll: true });
      return;
    }
    const el = this.modals[name];
    if (el) el.classList.add('active');
  }

  closeModal(name) {
    if (name === 'settings') {
      if (this.screens.settings?.classList.contains('active')) {
        const previousFocus = this._previousSettingsFocus;
        this._previousSettingsFocus = null;
        this.setScreen(this.settingsReturnScreen);
        previousFocus?.focus?.({ preventScroll: true });
      }
      return;
    }
    const el = this.modals[name];
    if (el) el.classList.remove('active');
  }

  setMapTag(name) {
    const el = $('map-tag');
    if (el) {
      el.textContent = name || 'BREAKWATER PORT';
      el.title = name || 'BREAKWATER PORT';
    }
  }

  enterLayoutEditor() {
    if (!this.screens.settings?.classList.contains('active')) return;
    this._layoutSettingsReturnScreen = this.settingsReturnScreen;
    this._layoutSettingsFocus = document.activeElement;
    this.setScreen(null);
  }

  exitLayoutEditor() {
    if (!this._layoutSettingsReturnScreen) return;
    this.settingsReturnScreen = this._layoutSettingsReturnScreen;
    this._layoutSettingsReturnScreen = null;
    this.setScreen('settings');
    this._layoutSettingsFocus?.focus?.({ preventScroll: true });
    this._layoutSettingsFocus = null;
  }

  // -------------------------------------------------------------------------
  // Loading & menu
  // -------------------------------------------------------------------------
  setLoading(progress, text) {
    const bar = $('loader-bar');
    if (bar) bar.style.width = Math.round(Math.max(0.06, Math.min(1, progress)) * 100) + '%';
    if (text) $('loading-text').textContent = text;
  }

  updateBestStats(stats) {
    const s = stats || {};
    $('best-score').textContent = Number(s.bestScore || 0).toLocaleString('id-ID');
    const rankEl = $('best-rank');
    if (s.bestRank) {
      rankEl.textContent = s.bestRank;
      rankEl.classList.remove('empty');
      rankEl.dataset.rank = s.bestRank;
    } else {
      rankEl.textContent = '-';
      rankEl.classList.add('empty');
    }
    $('best-combo').textContent = '×' + (s.bestCombo || 0);
  }

  // -------------------------------------------------------------------------
  // Countdown
  // -------------------------------------------------------------------------
  showCountdown(text, isGo = false) {
    const el = $('countdown');
    const span = $('countdown-text');
    el.classList.remove('hidden');
    el.classList.toggle('go', isGo);
    span.textContent = text;
    span.style.animation = 'none';
    void span.offsetWidth;
    span.style.animation = '';
  }

  hideCountdown() {
    $('countdown').classList.add('hidden');
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
  initMinimap(world) {
    this.minimap = new Minimap($('minimap'), world);
  }

  drawMinimap(entities, pickups, player) {
    if (this.minimap) this.minimap.draw(entities, pickups, player);
  }

  resetHud() {
    this._c = {};
    this.setHealth(100);
    this.setScore(0);
    this.setTimer(90);
    this.setKDA(0, 0);
    this.setCombo(0, 0);
    this.setSpawnProtect(null);
    this.setBuffs(null, 0);
    this.setDashCooldown(0);
    this.setFpsMeter(null);
    this.hideDeath();
    const ts = $('team-score');
    if (ts) ts.classList.add('hidden');
    $('killfeed').replaceChildren();
    $('damage-arrows').replaceChildren();
    $('shot-feedback').className = '';
    $('score-popup').className = '';
    $('hitmarker').className = '';
    $('low-hp').classList.remove('active');
    $('vignette').style.opacity = 0;
  }

  setHealth(hp, max = 100) {
    const clamped = Math.max(0, Math.min(max, hp));
    const rounded = Math.round(clamped);
    const key = rounded + '|' + max;
    if (this._c.health === key) return;
    this._c.health = key;
    $('hp-value').textContent = String(rounded);
    const fill = $('hp-fill');
    fill.style.width = (clamped / max * 100) + '%';
    fill.classList.toggle('mid', clamped <= 60 && clamped > 30);
    fill.classList.toggle('low', clamped <= 30);
    $('low-hp').classList.toggle('active', clamped > 0 && clamped <= 30);
  }

  setBuffs(overdriveSeconds, shieldHp) {
    const od = overdriveSeconds && overdriveSeconds > 0 ? overdriveSeconds.toFixed(1) : '';
    const sh = shieldHp && shieldHp > 0 ? Math.round(shieldHp) : 0;
    const key = od + '|' + sh;
    if (this._c.buffs === key) return;
    this._c.buffs = key;

    const odEl = $('buff-overdrive');
    odEl.classList.toggle('hidden', !od);
    if (od) $('buff-overdrive-sec').textContent = od;

    const shEl = $('buff-shield');
    shEl.classList.toggle('hidden', sh <= 0);
    if (sh > 0) $('buff-shield-val').textContent = String(sh);
  }

  setScore(score) {
    const key = String(score);
    if (this._c.score === key) return;
    this._c.score = key;
    $('score-value').textContent = Number(score).toLocaleString('id-ID');
  }

  setTimer(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const key = String(s);
    if (this._c.timer === key) return;
    this._c.timer = key;
    const m = Math.floor(s / 60);
    const r = s % 60;
    const el = $('match-timer');
    el.textContent = `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    el.classList.toggle('low-time', s <= 10);
  }

  setKDA(k, d) {
    const key = k + '|' + d;
    if (this._c.kda === key) return;
    this._c.kda = key;
    $('stat-k').textContent = String(k);
    $('stat-d').textContent = String(d);
  }

  setCombo(combo, ratio) {
    const show = combo >= 2;
    const pct = show ? Math.round(Math.max(0, Math.min(1, ratio)) * 20) * 5 : 0;
    const key = `${show ? combo : 0}|${pct}`;
    if (this._c.combo === key) return;
    this._c.combo = key;
    const pill = $('combo-pill');
    pill.classList.toggle('hidden', !show);
    if (show) {
      $('combo-text').textContent = `COMBO ×${combo}`;
      $('combo-fill').style.width = pct + '%';
    }
  }

  setSpawnProtect(remaining) {
    const active = remaining !== null && remaining > 0;
    const key = active ? remaining.toFixed(1) : 'none';
    if (this._c.sp === key) return;
    this._c.sp = key;
    const el = $('spawn-protect');
    if (!active) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    $('spawn-protect-sec').textContent = key;
  }

  setDashCooldown(remaining) {
    const active = remaining > 0.05;
    const key = active ? remaining.toFixed(1) : 'ready';
    if (this._c.dash === key) return;
    this._c.dash = key;
    const btn = $('btn-dash');
    if (!btn) return;
    btn.classList.toggle('cooldown', active);
    const label = $('dash-state');
    if (label) label.textContent = active ? remaining.toFixed(1) + 's' : 'SIAP';
  }

  setFpsMeter(text) {
    const el = $('fps-meter');
    if (!el) return;
    if (!text) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.textContent = text;
  }

  pulseCrosshair() {
    const ch = $('crosshair');
    ch.classList.add('firing');
    clearTimeout(this.crosshairTimer);
    this.crosshairTimer = setTimeout(() => ch.classList.remove('firing'), 70);
  }

  showHitmarker(kind) {
    const el = $('hitmarker');
    el.className = 'show' + (kind ? ' ' + kind : '');
    clearTimeout(this.hitmarkerTimer);
    this.hitmarkerTimer = setTimeout(() => { el.className = ''; }, 180);
  }

  showPopup(text, kind, sub = '') {
    const el = $('shot-feedback');
    el.textContent = text;
    el.className = 'show' + (kind ? ' ' + kind : '');
    const sp = $('score-popup');
    if (sub) {
      sp.textContent = sub;
      sp.className = 'show';
    } else {
      sp.className = '';
    }
    clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => {
      el.className = '';
      sp.className = '';
    }, 760);
  }

  addKillfeed(attacker, victim, opts = {}) {
    const feed = $('killfeed');
    const item = document.createElement('div');
    item.className = 'kf-item' + (opts.me ? ' me' : '');
    const mk = (ent) => {
      const s = document.createElement('span');
      s.className = ent.isPlayer || ent.team === 'blue' ? 'b' : 'r';
      s.textContent = ent.name;
      return s;
    };
    if (attacker) item.append(mk(attacker));
    else item.append(document.createTextNode('SISTEM'));
    if (opts.headshot) {
      const hs = document.createElement('span');
      hs.className = 'hs';
      hs.textContent = ' ◆ HS ';
      item.append(hs);
    } else {
      item.append(document.createTextNode(' › '));
    }
    item.append(mk(victim));
    feed.prepend(item);
    while (feed.children.length > 4) feed.lastElementChild.remove();
    setTimeout(() => { if (item.parentNode) item.remove(); }, 3600);
  }

  showDamageFrom(angleRad) {
    const wrap = $('damage-arrows');
    const arrow = document.createElement('div');
    arrow.className = 'dmg-arrow';
    arrow.style.transform = `rotate(${angleRad}rad) translateY(-112px)`;
    wrap.appendChild(arrow);
    setTimeout(() => { arrow.style.opacity = '0'; }, 550);
    setTimeout(() => { arrow.remove(); }, 1000);
  }

  flashDamage() {
    const v = $('vignette');
    v.style.opacity = '1';
    clearTimeout(this.vignetteTimer);
    this.vignetteTimer = setTimeout(() => { v.style.opacity = '0'; }, 160);
  }

  showDeath(seconds) {
    $('death-overlay').classList.remove('hidden');
    $('respawn-count').textContent = String(Math.max(0, Math.ceil(seconds)));
  }

  updateRespawnCount(seconds) {
    const key = String(Math.max(0, Math.ceil(seconds)));
    if (this._c.respawn === key) return;
    this._c.respawn = key;
    $('respawn-count').textContent = key;
  }

  hideDeath() {
    $('death-overlay').classList.add('hidden');
    this._c.respawn = '';
  }

  // -------------------------------------------------------------------------
  // Hasil (Skor Attack)
  // -------------------------------------------------------------------------
  showResults({ rank, score, isNewBest, kills, deaths, bestCombo, accuracy, timeText, bestScore, mode = 'ffa', teamBlue = 0, teamRed = 0 }) {
    const isTeam = mode === 'team';
    $('results-eyebrow').textContent = isTeam
      ? (teamBlue > teamRed ? 'TIM BIRU MENANG' : teamBlue < teamRed ? 'TIM MERAH MENANG' : 'SERI')
      : 'WAKTU HABIS';
    $('results-title').textContent = isTeam ? 'SKOR ATTACK · TIM' : 'SKOR ATTACK · FFA';
    const badge = $('results-rank');
    badge.textContent = rank;
    badge.dataset.rank = rank;
    $('results-score').textContent = Number(score).toLocaleString('id-ID');
    $('results-best').classList.toggle('hidden', !isNewBest);

    const stats = $('results-stats');
    stats.replaceChildren();
    const items = [
      ['KILL', String(kills)],
      ['MATI', String(deaths)],
      ['COMBO TERBAIK', '×' + bestCombo],
      ['AKURASI', accuracy + '%'],
    ];
    if (isTeam) items.push(['TIM BIRU', String(teamBlue)], ['TIM MERAH', String(teamRed)]);
    stats.classList.toggle('wide', items.length > 4);
    for (const [label, value] of items) {
      const box = document.createElement('div');
      box.className = 'stat-box';
      const l = document.createElement('span');
      l.textContent = label;
      const v = document.createElement('b');
      v.textContent = value;
      box.append(l, v);
      stats.appendChild(box);
    }
    $('results-meta').textContent = `Waktu ${timeText} · Rekor skor ${Number(bestScore || 0).toLocaleString('id-ID')}`;
  }

  toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }
}
