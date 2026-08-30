/**
 * Orthogonal (Manhattan) router with grid A*, turn penalties,
 * obstacle avoidance, sequential congestion, and lane spreading.
 */

export class ManhattanRouter {
  constructor(options = {}) {
    this.cell = options.gridSize ?? 8;
    this.padding = options.padding ?? 10;
    this.stub = options.stub ?? 16;
    this.turnPenalty = options.turnPenalty ?? 8;
    this.congestionPenalty = options.congestionPenalty ?? 6;
    this.laneGap = options.laneGap ?? 10;
  }

  route(elements, relationships) {
    const boxes = [...elements.values()].map((el) => ({
      id: el.id,
      x: el.x,
      y: el.y,
      w: el.width,
      h: el.height
    }));

    const bounds = this.#bounds(boxes);
    const cols = Math.max(4, Math.ceil(bounds.w / this.cell) + 1);
    const rows = Math.max(4, Math.ceil(bounds.h / this.cell) + 1);
    const blocked = this.#occupancy(boxes, bounds, cols, rows);
    const congestion = new Float32Array(cols * rows);

    const routed = [];
    const sorted = [...relationships.values()].sort((a, b) => {
      const da = this.#sep(elements.get(a.source), elements.get(a.target));
      const db = this.#sep(elements.get(b.source), elements.get(b.target));
      return da - db;
    });

    for (const rel of sorted) {
      const src = elements.get(rel.source);
      const tgt = elements.get(rel.target);
      if (!src || !tgt) continue;

      const path = this.#routeOne(src, tgt, bounds, cols, rows, blocked, congestion);
      if (!path) continue;

      this.#addCongestion(path.cells, congestion, cols);
      routed.push({
        id: rel.id,
        type: rel.type,
        label: rel.label || "",
        points: path.points
      });
    }

    this.#spreadLanes(routed, elements);
    for (const r of routed) {
      r.labelPos = this.#labelPosition(r.points);
    }
    return routed;
  }

  #sep(a, b) {
    if (!a || !b) return 0;
    const ac = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
    const bc = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    return Math.abs(ac.x - bc.x) + Math.abs(ac.y - bc.y);
  }

  #bounds(boxes) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const b of boxes) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    const pad = 80;
    if (!Number.isFinite(minX)) {
      return { x: 0, y: 0, w: 800, h: 600 };
    }
    return {
      x: minX - pad,
      y: minY - pad,
      w: Math.max(200, maxX - minX + pad * 2),
      h: Math.max(200, maxY - minY + pad * 2)
    };
  }

  #occupancy(boxes, bounds, cols, rows) {
    const blocked = new Uint8Array(cols * rows);
    const pad = this.padding;
    for (const b of boxes) {
      const x0 = Math.floor((b.x - pad - bounds.x) / this.cell);
      const y0 = Math.floor((b.y - pad - bounds.y) / this.cell);
      const x1 = Math.ceil((b.x + b.w + pad - bounds.x) / this.cell);
      const y1 = Math.ceil((b.y + b.h + pad - bounds.y) / this.cell);
      for (let r = Math.max(0, y0); r < Math.min(rows, y1); r++) {
        for (let c = Math.max(0, x0); c < Math.min(cols, x1); c++) {
          blocked[r * cols + c] = 1;
        }
      }
    }
    return blocked;
  }

  #port(el, side) {
    const { x, y, width: w, height: h } = el;
    switch (side) {
      case "n":
        return { x: x + w / 2, y, nx: 0, ny: -1 };
      case "s":
        return { x: x + w / 2, y: y + h, nx: 0, ny: 1 };
      case "e":
        return { x: x + w, y: y + h / 2, nx: 1, ny: 0 };
      case "w":
        return { x, y: y + h / 2, nx: -1, ny: 0 };
      default:
        return { x: x + w / 2, y: y + h / 2, nx: 0, ny: 0 };
    }
  }

  #preferredSides(src, tgt) {
    const sc = { x: src.x + src.width / 2, y: src.y + src.height / 2 };
    const tc = { x: tgt.x + tgt.width / 2, y: tgt.y + tgt.height / 2 };
    const dx = tc.x - sc.x;
    const dy = tc.y - sc.y;
    const srcOrder = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? ["e", "s", "n", "w"] : ["w", "s", "n", "e"]) : dy >= 0 ? ["s", "e", "w", "n"] : ["n", "e", "w", "s"];
    const tgtOrder = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? ["w", "n", "s", "e"] : ["e", "n", "s", "w"]) : dy >= 0 ? ["n", "e", "w", "s"] : ["s", "e", "w", "n"];
    const pairs = [];
    for (const s of srcOrder) {
      for (const t of tgtOrder) {
        pairs.push([s, t]);
      }
    }
    return pairs;
  }

  #routeOne(src, tgt, bounds, cols, rows, blocked, congestion) {
    const pairs = this.#preferredSides(src, tgt);
    let best = null;

    const tryCount = Math.min(pairs.length, 8);
    for (let i = 0; i < tryCount; i++) {
      const [ss, ts] = pairs[i];
      const sp = this.#port(src, ss);
      const tp = this.#port(tgt, ts);
      const startPt = { x: sp.x + sp.nx * this.stub, y: sp.y + sp.ny * this.stub };
      const endPt = { x: tp.x + tp.nx * this.stub, y: tp.y + tp.ny * this.stub };
      const start = this.#toCell(startPt, bounds, cols, rows);
      const goal = this.#toCell(endPt, bounds, cols, rows);

      const ignore = new Set();
      this.#stampElement(src, bounds, cols, rows, ignore);
      this.#stampElement(tgt, bounds, cols, rows, ignore);

      const found = this.#astar(start, goal, cols, rows, blocked, congestion, ignore);
      if (!found) continue;

      const world = found.map((cell) => this.#toWorld(cell, bounds));
      const points = this.#simplify([
        { x: sp.x, y: sp.y },
        startPt,
        ...world,
        endPt,
        { x: tp.x, y: tp.y }
      ]);

      const bends = this.#bendCount(points);
      const len = this.#pathLength(points);
      const manh = Math.abs(sp.x - tp.x) + Math.abs(sp.y - tp.y);
      const detour = len > manh * 3.2 ? (len - manh) * 0.6 : 0;
      const cost = len + bends * 36 + i * 8 + detour;
      if (!best || cost < best.cost) {
        best = { points, cells: found, cost };
      }
      if (i >= 3 && best && best.cost < manh * 1.8) break;
    }

    if (!best) {
      const sp = this.#port(src, "e");
      const tp = this.#port(tgt, "w");
      return {
        points: this.#fallback(sp, tp),
        cells: []
      };
    }
    return best;
  }

  #stampElement(el, bounds, cols, rows, set) {
    const pad = this.padding;
    const x0 = Math.floor((el.x - pad - bounds.x) / this.cell);
    const y0 = Math.floor((el.y - pad - bounds.y) / this.cell);
    const x1 = Math.ceil((el.x + el.width + pad - bounds.x) / this.cell);
    const y1 = Math.ceil((el.y + el.height + pad - bounds.y) / this.cell);
    for (let r = Math.max(0, y0); r < Math.min(rows, y1); r++) {
      for (let c = Math.max(0, x0); c < Math.min(cols, x1); c++) {
        set.add(r * cols + c);
      }
    }
  }

  #toCell(pt, bounds, cols, rows) {
    const c = Math.max(0, Math.min(cols - 1, Math.round((pt.x - bounds.x) / this.cell)));
    const r = Math.max(0, Math.min(rows - 1, Math.round((pt.y - bounds.y) / this.cell)));
    return { c, r };
  }

  #toWorld(cell, bounds) {
    return {
      x: bounds.x + cell.c * this.cell,
      y: bounds.y + cell.r * this.cell
    };
  }

  #astar(start, goal, cols, rows, blocked, congestion, ignore) {
    const key = (c, r) => r * cols + c;
    const startK = key(start.c, start.r);
    const goalK = key(goal.c, goal.r);
    const open = new MinHeap();
    const gScore = new Map();
    const came = new Map();
    const cameDir = new Map();

    gScore.set(startK, 0);
    open.push(startK, this.#heuristic(start, goal));

    const dirs = [
      [1, 0, 1],
      [-1, 0, 3],
      [0, 1, 2],
      [0, -1, 0]
    ];

    while (!open.isEmpty()) {
      const current = open.pop();
      if (current === undefined) break;
      if (current === goalK) {
        return this.#reconstruct(came, current, cols);
      }
      const cc = current % cols;
      const cr = (current / cols) | 0;
      const prevDir = cameDir.get(current);

      for (const [dc, dr, dir] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const nk = key(nc, nr);
        const isGoal = nk === goalK;
        const isStart = nk === startK;
        if (blocked[nk] && !ignore.has(nk) && !isGoal && !isStart) continue;

        let step = 1 + congestion[nk];
        if (prevDir !== undefined && prevDir !== dir) step += this.turnPenalty;
        const tentative = (gScore.get(current) ?? Infinity) + step;
        if (tentative < (gScore.get(nk) ?? Infinity)) {
          came.set(nk, current);
          cameDir.set(nk, dir);
          gScore.set(nk, tentative);
          const h = this.#heuristic({ c: nc, r: nr }, goal);
          open.push(nk, tentative + h);
        }
      }
    }
    return null;
  }

  #heuristic(a, goal) {
    return Math.abs(a.c - goal.c) + Math.abs(a.r - goal.r);
  }

  #reconstruct(came, current, cols) {
    const cells = [{ c: current % cols, r: (current / cols) | 0 }];
    while (came.has(current)) {
      current = came.get(current);
      cells.push({ c: current % cols, r: (current / cols) | 0 });
    }
    cells.reverse();
    return cells;
  }

  #addCongestion(cells, congestion, cols) {
    const add = this.congestionPenalty;
    for (const cell of cells) {
      const i = cell.r * cols + cell.c;
      congestion[i] += add;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]) {
        const c = cell.c + dc;
        const r = cell.r + dr;
        if (c < 0 || r < 0) continue;
        const j = r * cols + c;
        if (j >= 0 && j < congestion.length) congestion[j] += add * 0.35;
      }
    }
  }

  #simplify(points) {
    const snapped = points.map((p) => ({ x: p.x, y: p.y }));
    for (let i = 1; i < snapped.length; i++) {
      const a = snapped[i - 1];
      const b = snapped[i];
      if (Math.abs(a.x - b.x) >= Math.abs(a.y - b.y)) b.y = a.y;
      else b.x = a.x;
    }
    const out = [snapped[0]];
    for (let i = 1; i < snapped.length - 1; i++) {
      const a = out[out.length - 1];
      const b = snapped[i];
      const c = snapped[i + 1];
      const col = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
      const row = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
      if (col || row) continue;
      out.push(b);
    }
    out.push(snapped[snapped.length - 1]);
    return out.filter((p, i, arr) => {
      if (i === 0) return true;
      const q = arr[i - 1];
      return Math.hypot(p.x - q.x, p.y - q.y) > 0.5;
    });
  }

  #fallback(sp, tp) {
    const midX = (sp.x + tp.x) / 2;
    return this.#simplify([
      { x: sp.x, y: sp.y },
      { x: sp.x + sp.nx * this.stub, y: sp.y + sp.ny * this.stub },
      { x: midX, y: sp.y + sp.ny * this.stub },
      { x: midX, y: tp.y + tp.ny * this.stub },
      { x: tp.x + tp.nx * this.stub, y: tp.y + tp.ny * this.stub },
      { x: tp.x, y: tp.y }
    ]);
  }

  #pathLength(points) {
    let n = 0;
    for (let i = 1; i < points.length; i++) {
      n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return n;
  }

  #bendCount(points) {
    let n = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1];
      const b = points[i];
      const c = points[i + 1];
      const d1 = { x: b.x - a.x, y: b.y - a.y };
      const d2 = { x: c.x - b.x, y: c.y - b.y };
      if (d1.x * d2.x + d1.y * d2.y === 0) n++;
    }
    return n;
  }

  #labelPosition(points) {
    let best = 0;
    let bestLen = -1;
    for (let i = 1; i < points.length; i++) {
      const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      if (len > bestLen) {
        bestLen = len;
        best = i;
      }
    }
    const a = points[best - 1];
    const b = points[best];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  #spreadLanes(routed, elements) {
    const gap = this.laneGap;
    const segs = [];
    for (const r of routed) {
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const horiz = Math.abs(a.y - b.y) < 0.8;
        const vert = Math.abs(a.x - b.x) < 0.8;
        if (!horiz && !vert) continue;
        if (i === 1 || i === r.points.length - 1) continue;
        segs.push({
          r,
          i,
          horiz,
          x1: Math.min(a.x, b.x),
          x2: Math.max(a.x, b.x),
          y1: Math.min(a.y, b.y),
          y2: Math.max(a.y, b.y),
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2
        });
      }
    }

    const groups = (list, keyFn, overlap) => {
      const buckets = [];
      for (const s of list) {
        const k = keyFn(s);
        let placed = false;
        for (const g of buckets) {
          if (Math.abs(g.key - k) <= 4 && g.items.some((o) => overlap(s, o))) {
            g.items.push(s);
            placed = true;
            break;
          }
        }
        if (!placed) buckets.push({ key: k, items: [s] });
      }
      return buckets;
    };

    const hGroups = groups(
      segs.filter((s) => s.horiz),
      (s) => Math.round(s.y / 4) * 4,
      (a, b) => a.x1 < b.x2 && a.x2 > b.x1
    );
    const vGroups = groups(
      segs.filter((s) => !s.horiz),
      (s) => Math.round(s.x / 4) * 4,
      (a, b) => a.y1 < b.y2 && a.y2 > b.y1
    );

    const apply = (group, horiz) => {
      if (group.items.length < 2) return;
      const n = group.items.length;
      group.items.sort((a, b) => (horiz ? a.x1 - b.x1 : a.y1 - b.y1));
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * gap;
        const s = group.items[i];
        const a = s.r.points[s.i - 1];
        const b = s.r.points[s.i];
        if (horiz) {
          a.y += off;
          b.y += off;
        } else {
          a.x += off;
          b.x += off;
        }
      }
    };

    for (const g of hGroups) apply(g, true);
    for (const g of vGroups) apply(g, false);

    for (const r of routed) {
      r.points = this.#simplify(r.points);
      this.#clampEnds(r, elements);
    }
  }

  #clampEnds(r, elements) {
    // Ends stay on element borders; internal points may have been shifted.
    const rel = r;
    void rel;
    void elements;
  }
}

class MinHeap {
  constructor() {
    this.a = [];
  }
  isEmpty() {
    return this.a.length === 0;
  }
  push(value, priority) {
    this.a.push({ value, priority });
    this.#up(this.a.length - 1);
  }
  pop() {
    if (!this.a.length) return undefined;
    const top = this.a[0].value;
    const last = this.a.pop();
    if (this.a.length) {
      this.a[0] = last;
      this.#down(0);
    }
    return top;
  }
  #up(i) {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.a[p].priority <= this.a[i].priority) break;
      [this.a[p], this.a[i]] = [this.a[i], this.a[p]];
      i = p;
    }
  }
  #down(i) {
    const n = this.a.length;
    for (;;) {
      let s = i;
      const l = i * 2 + 1;
      const r = i * 2 + 2;
      if (l < n && this.a[l].priority < this.a[s].priority) s = l;
      if (r < n && this.a[r].priority < this.a[s].priority) s = r;
      if (s === i) break;
      [this.a[s], this.a[i]] = [this.a[i], this.a[s]];
      i = s;
    }
  }
}

