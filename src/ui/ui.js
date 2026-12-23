import { TEAM_BLUE } from '../core/config.js';
import { Minimap } from './minimap.js';

// ============================================================================
// UI — semua layar (loading, menu, modal, pause, hasil) + HUD.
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
      results: $('screen-results'),
    };
    this.modals = {
      howto: $('screen-howto'),
      settings: $('screen-settings'),
    };

    this.hitmarkerTimer = null;
    this.feedbackTimer = null;
    this.crosshairTimer = null;
    this.vignetteTimer = null;
    this.minimap = null;
    this._c = {}; // cache nilai DOM agar tidak menulis ulang tiap frame

    this._bind();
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

    click('btn-play', () => this.handlers.onPlay?.());
    click('btn-howto', () => this.openModal('howto'));
    click('btn-settings', () => this.openModal('settings'));
    click('btn-pause', () => this.handlers.onPause?.());
    click('btn-resume', () => this.handlers.onResume?.());
    click('btn-quit', () => this.handlers.onQuit?.());
    click('btn-pause-settings', () => this.openModal('settings'));
    click('btn-rematch', () => this.handlers.onRematch?.());
    click('btn-menu', () => this.handlers.onMenu?.());

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        this.closeModal(btn.dataset.close);
      });
    });

    // Difficulty (di menu & di pengaturan — sinkron)
    document.querySelectorAll('#difficulty-seg button, #difficulty-seg-2 button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.ui();
        this.updateSetting('difficulty', btn.dataset.difficulty);
      });
    });

    // Kualitas grafis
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

    $('set-haptics').addEventListener('change', (e) => {
      this.updateSetting('haptics', e.target.checked);
    });

    // Mute
    $('btn-mute').addEventListener('click', () => {
      this.audio.unlock();
      this.settings.muted = !this.settings.muted;
      this.audio.setMuted(this.settings.muted);
      this.refreshMuteUI();
      this.onSettingsChange(this.settings);
    });

    // Fullscreen
    $('btn-fullscreen').addEventListener('click', () => {
      this.audio.unlock();
      this.handlers.onToggleFullscreen?.();
    });
    const fsHandler = () => this.refreshFullscreenUI();
    document.addEventListener('fullscreenchange', fsHandler);
    document.addEventListener('webkitfullscreenchange', fsHandler);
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
  }

  openModal(name) {
    const el = this.modals[name];
    if (el) el.classList.add('active');
  }

  closeModal(name) {
    const el = this.modals[name];
    if (el) el.classList.remove('active');
  }

  // -------------------------------------------------------------------------
  // Loading & menu
  // -------------------------------------------------------------------------
  setLoading(progress, text) {
    const bar = $('loader-bar');
    if (bar) bar.style.width = Math.round(Math.max(0.06, Math.min(1, progress)) * 100) + '%';
    if (text) $('loading-text').textContent = text;
  }

  updateLastMatch(stats) {
    const box = $('last-match');
    const text = $('last-match-text');
    if (!stats || !stats.lastMatch) { box.classList.add('hidden'); return; }
    const m = stats.lastMatch;
    box.classList.remove('hidden');
    text.replaceChildren();
    const res = document.createElement('span');
    res.className = m.result === 'win' ? 'win' : (m.result === 'lose' ? 'lose' : '');
    res.textContent = m.result === 'win' ? 'MENANG' : (m.result === 'lose' ? 'KALAH' : 'SERI');
    text.append(res, document.createTextNode(`  ${m.blueScore}–${m.redScore} · ${m.kills}K / ${m.deaths}D / ${m.assists}A`));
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
    this.setAmmo(24, 24, false);
    this.setScore(0, 0);
    this.setTimer(180);
    this.setKDA(0, 0, 0);
    this.setSpawnProtect(null);
    this.showReload(null);
    this.hideDeath();
    $('killfeed').replaceChildren();
    $('damage-arrows').replaceChildren();
    $('shot-feedback').className = '';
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

  setAmmo(ammo, max, reloading) {
    const key = `${ammo}|${max}|${reloading}`;
    if (this._c.ammo === key) return;
    this._c.ammo = key;
    const val = $('ammo-value');
    const shown = Math.max(0, Math.round(ammo));
    val.textContent = reloading ? '··' : String(shown);
    val.classList.toggle('low', !reloading && shown <= 6);
    $('ammo-max').textContent = String(max);
    $('ammo-label').textContent = reloading ? 'RELOAD' : 'AMMO';
  }

  setScore(blue, red) {
    const key = blue + '|' + red;
    if (this._c.score === key) return;
    this._c.score = key;
    $('score-blue').textContent = String(blue);
    $('score-red').textContent = String(red);
  }

  setTimer(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const key = String(s);
    if (this._c.timer === key) return;
    this._c.timer = key;
    const m = Math.floor(s / 60);
    const r = s % 60;
    $('match-timer').textContent = `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  setTarget(kills) {
    $('match-target').textContent = `TARGET ${kills} KILL`;
  }

  setKDA(k, d, a) {
    const key = `${k}|${d}|${a}`;
    if (this._c.kda === key) return;
    this._c.kda = key;
    $('stat-k').textContent = String(k);
    $('stat-d').textContent = String(d);
    $('stat-a').textContent = String(a);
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

  showReload(progress) {
    const key = progress === null ? 'none' : String(Math.round(Math.max(0, Math.min(1, progress)) * 100));
    if (this._c.reload === key) return;
    this._c.reload = key;
    const el = $('reload-hint');
    const ch = $('crosshair');
    if (progress === null) {
      el.classList.add('hidden');
      ch.classList.remove('reloading');
      return;
    }
    el.classList.remove('hidden');
    ch.classList.add('reloading');
    $('reload-fill').style.width = key + '%';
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

  showPopup(text, kind) {
    const el = $('shot-feedback');
    el.textContent = text;
    el.className = 'show' + (kind ? ' ' + kind : '');
    clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => { el.className = ''; }, 700);
  }

  addKillfeed(attacker, victim, opts = {}) {
    const feed = $('killfeed');
    const item = document.createElement('div');
    item.className = 'kf-item' + (opts.me ? ' me' : '');
    const mk = (name, team) => {
      const s = document.createElement('span');
      s.className = team === TEAM_BLUE ? 'b' : 'r';
      s.textContent = name;
      return s;
    };
    if (attacker) item.append(mk(attacker.name, attacker.team));
    else item.append(document.createTextNode('Sistem'));
    if (opts.headshot) {
      const hs = document.createElement('span');
      hs.className = 'hs';
      hs.textContent = ' ◆ HS ';
      item.append(hs);
    } else {
      item.append(document.createTextNode(' › '));
    }
    item.append(mk(victim.name, victim.team));
    feed.prepend(item);
    while (feed.children.length > 5) feed.lastElementChild.remove();
    setTimeout(() => { if (item.parentNode) item.remove(); }, 4200);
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
    $('respawn-count').textContent = String(Math.max(0, Math.ceil(seconds)));
  }

  hideDeath() {
    $('death-overlay').classList.add('hidden');
  }

  // -------------------------------------------------------------------------
  // Results
  // -------------------------------------------------------------------------
  showResults({ result, reason, blueScore, redScore, rows, player, timeText }) {
    const title = $('results-title');
    title.textContent = result === 'win' ? 'KEMENANGAN' : (result === 'lose' ? 'KEKALAHAN' : 'SERI');
    title.className = result === 'win' ? 'win' : (result === 'lose' ? 'lose' : 'draw');
    $('results-eyebrow').textContent = reason;
    $('results-blue').textContent = String(blueScore);
    $('results-red').textContent = String(redScore);
    $('results-meta').textContent = `K ${player.kills} · D ${player.deaths} · A ${player.assists}  |  Waktu ${timeText}`;

    const table = $('results-table');
    table.replaceChildren();
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    for (const [label, cls] of [['#', ''], ['PEMAIN', ''], ['K', 'num'], ['D', 'num'], ['A', 'num'], ['SKOR', 'num']]) {
      const th = document.createElement('th');
      th.textContent = label;
      if (cls) th.className = cls;
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      if (r.isPlayer) tr.classList.add('me');
      if (i === 0) tr.classList.add('mvp');
      const rank = document.createElement('td');
      rank.textContent = i === 0 ? '★' : String(i + 1);
      const name = document.createElement('td');
      const dot = document.createElement('span');
      dot.className = 'team-dot ' + (r.team === TEAM_BLUE ? 'blue' : 'red');
      name.append(dot, document.createTextNode(r.name + (i === 0 ? ' · MVP' : '')));
      tr.append(rank, name);
      for (const v of [r.kills, r.deaths, r.assists, r.score]) {
        const td = document.createElement('td');
        td.className = 'num';
        td.textContent = String(v);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
  }

  toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }
}
