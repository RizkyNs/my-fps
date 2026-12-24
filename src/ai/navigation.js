// ============================================================================
// Navigasi grid + A* untuk bot.
// Ukuran grid dibangun dari bounds map aktif dengan sel 2×2.
// ============================================================================

import { CONFIG } from '../core/config.js';

class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (a.length === 1) return a.pop();
    const top = a[0];
    a[0] = a.pop();
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let smallest = i;
      if (l < a.length && a[l].f < a[smallest].f) smallest = l;
      if (r < a.length && a[r].f < a[smallest].f) smallest = r;
      if (smallest === i) break;
      [a[i], a[smallest]] = [a[smallest], a[i]];
      i = smallest;
    }
    return top;
  }
}

export class NavGrid {
  constructor(world, cell = 2) {
    this.world = world;
    this.cell = cell;
    this._build();
  }

  setWorld(world) {
    this.world = world;
    this._build();
  }

  _build() {
    const bounds = this.world.map.bounds;
    this.cols = Math.floor((bounds.maxX - bounds.minX) / this.cell);
    this.rows = Math.floor((bounds.maxZ - bounds.minZ) / this.cell);
    this.originX = bounds.minX;
    this.originZ = bounds.minZ;
    this.blocked = new Uint8Array(this.cols * this.rows);
    const clearance = CONFIG.bot.radius + 0.18;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = this.cellToX(c);
        const z = this.cellToZ(r);
        this.blocked[r * this.cols + c] = this.world.isBlocked(x, z, clearance) ? 1 : 0;
      }
    }

    // buffer A* (dipakai ulang, tanpa alokasi per pencarian)
    const n = this.cols * this.rows;
    this._g = new Float32Array(n);
    this._came = new Int32Array(n);
    this._seen = new Uint32Array(n);
    this._closedStamp = new Uint32Array(n);
    this._searchId = 0;
    this._heap = new MinHeap();
  }

  colsRows() { return { cols: this.cols, rows: this.rows }; }
  cellToX(c) { return this.originX + (c + 0.5) * this.cell; }
  cellToZ(r) { return this.originZ + (r + 0.5) * this.cell; }
  xToCell(x) { return Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.originX) / this.cell))); }
  zToCell(z) { return Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.originZ) / this.cell))); }
  idx(c, r) { return r * this.cols + c; }
  inside(c, r) { return c >= 0 && r >= 0 && c < this.cols && r < this.rows; }
  free(c, r) { return this.inside(c, r) && !this.blocked[this.idx(c, r)]; }

  /** Cari sel bebas terdekat (BFS ring) dari (c,r). */
  nearestFree(c, r, maxRing = 6) {
    c = Math.max(0, Math.min(this.cols - 1, c));
    r = Math.max(0, Math.min(this.rows - 1, r));
    if (this.free(c, r)) return { c, r };
    for (let ring = 1; ring <= maxRing; ring++) {
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (this.free(nc, nr)) return { c: nc, r: nr };
        }
      }
    }
    return null;
  }

  pointToNearestFree(x, z) {
    const cell = this.nearestFree(this.xToCell(x), this.zToCell(z));
    if (!cell) return null;
    return { x: this.cellToX(cell.c), z: this.cellToZ(cell.r) };
  }

  /** Apakah garis lurus a→b bebas hambatan di grid? */
  lineFree(ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / (this.cell * 0.5)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const c = this.xToCell(ax + dx * t);
      const r = this.zToCell(az + dz * t);
      if (!this.free(c, r)) return false;
    }
    return true;
  }

  randomFreePoint(rng = Math.random) {
    for (let i = 0; i < 60; i++) {
      const c = Math.floor(rng() * this.cols);
      const r = Math.floor(rng() * this.rows);
      if (this.free(c, r)) return { x: this.cellToX(c), z: this.cellToZ(r) };
    }
    return { x: 0, z: 0 };
  }

  /**
   * A* dari (sx,sz) ke (tx,tz).
   * @returns {Array<{x:number,z:number}>} daftar waypoint (tanpa titik start), atau [].
   */
  findPath(sx, sz, tx, tz) {
    const start = this.nearestFree(this.xToCell(sx), this.zToCell(sz));
    const goal = this.nearestFree(this.xToCell(tx), this.zToCell(tz));
    if (!start || !goal) return [];
    const sc = start.c;
    const sr = start.r;
    const gc = goal.c;
    const gr = goal.r;
    const startIdx = this.idx(sc, sr);
    const goalIdx = this.idx(gc, gr);

    // Target tepat berada di sel start & terlihat lurus → langsung.
    if (startIdx === goalIdx) {
      return [{ x: tx, z: tz }];
    }

    const cols = this.cols;
    const stamp = ++this._searchId;
    const g = this._g;
    const came = this._came;
    const seen = this._seen;
    const closedStamp = this._closedStamp;
    const heap = this._heap;
    heap.items.length = 0;

    g[startIdx] = 0;
    came[startIdx] = -1;
    seen[startIdx] = stamp;

    const heuristic = (c, r) => {
      const dx = Math.abs(c - gc);
      const dz = Math.abs(r - gr);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };

    heap.push({ idx: startIdx, f: heuristic(sc, sr) });

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
    ];

    let found = false;
    while (heap.size > 0) {
      const node = heap.pop();
      const idx = node.idx;
      if (closedStamp[idx] === stamp) continue;
      closedStamp[idx] = stamp;
      if (idx === goalIdx) { found = true; break; }

      const c = idx % cols;
      const r = (idx - c) / cols;

      for (let k = 0; k < 8; k++) {
        const dc = dirs[k][0];
        const dr = dirs[k][1];
        const cost = dirs[k][2];
        const nc = c + dc;
        const nr = r + dr;
        if (!this.free(nc, nr)) continue;
        // diagonal tidak boleh menembus sudut tembok
        if (dc !== 0 && dr !== 0) {
          if (!this.free(c + dc, r) || !this.free(c, r + dr)) continue;
        }
        const nIdx = this.idx(nc, nr);
        const tentative = g[idx] + cost;
        if (seen[nIdx] === stamp && tentative >= g[nIdx]) continue;
        seen[nIdx] = stamp;
        g[nIdx] = tentative;
        came[nIdx] = idx;
        heap.push({ idx: nIdx, f: tentative + heuristic(nc, nr) });
      }
    }

    if (!found) return [];

    const cells = [];
    let cur = goalIdx;
    let guard = 0;
    while (cur !== -1 && cur !== startIdx && guard++ < 5000) {
      const c = cur % cols;
      const r = (cur - c) / cols;
      cells.push({ x: this.cellToX(c), z: this.cellToZ(r) });
      cur = came[cur];
    }
    cells.reverse();

    if (!cells.length) return [{ x: tx, z: tz }];

    // Titik terakhir: pakai koordinat target asli bila sel target bebas & tidak terhalang.
    const targetBlocked = this.world.isBlocked(tx, tz, CONFIG.bot.radius);
    if (!targetBlocked && this.lineFree(cells[cells.length - 1].x, cells[cells.length - 1].z, tx, tz)) {
      cells[cells.length - 1] = { x: tx, z: tz };
    }

    // Path smoothing: lompati waypoint selama garis lurus bebas hambatan.
    const out = [];
    let i = 0;
    let fromX = sx;
    let fromZ = sz;
    while (i < cells.length) {
      let far = i;
      for (let j = cells.length - 1; j > i; j--) {
        if (this.lineFree(fromX, fromZ, cells[j].x, cells[j].z)) { far = j; break; }
      }
      out.push(cells[far]);
      fromX = cells[far].x;
      fromZ = cells[far].z;
      i = far + 1;
    }
    return out;
  }
}
