import {
  ELEMENT_TYPES,
  LAYERS,
  elementDefaults,
  labelForType,
  layerStyle,
  relationshipStyle
} from "./types.js";
import { ManhattanRouter } from "./router.js";

const NS = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "textContent") node.textContent = v;
    else node.setAttribute(k, String(v));
  }
  for (const child of children) node.appendChild(child);
  return node;
}

function wrapLabel(name, maxChars = 18) {
  const words = String(name).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export class ArchimateView {
  /**
   * @param {string|HTMLElement} container
   * @param {object} [options]
   */
  constructor(container, options = {}) {
    this.container = typeof container === "string" ? document.querySelector(container) : container;
    if (!this.container) throw new Error("ArchimateView: container not found");

    this.options = {
      width: options.width ?? 1400,
      height: options.height ?? 900,
      storageKey: options.storageKey ?? "archimate-js-view",
      gridSize: options.gridSize ?? 8,
      ...options
    };

    this.elements = new Map();
    this.relationships = new Map();
    this.router = new ManhattanRouter({
      gridSize: this.options.gridSize,
      padding: options.padding ?? 10,
      stub: options.stub ?? 16
    });

    this._routed = [];
    this._drag = null;
    this._onChange = options.onChange ?? null;

    this._buildShell();
    this._bind();
  }

  addElement(spec) {
    const def = elementDefaults(spec.type);
    const node = {
      id: spec.id,
      name: spec.name ?? spec.id,
      type: spec.type,
      x: spec.x ?? 40,
      y: spec.y ?? 40,
      width: spec.width ?? def.width,
      height: spec.height ?? def.height
    };
    this.elements.set(node.id, node);
    return node;
  }

  addRelationship(spec) {
    const rel = {
      id: spec.id,
      type: spec.type ?? "association",
      source: spec.source,
      target: spec.target,
      label: spec.label ?? ""
    };
    this.relationships.set(rel.id, rel);
    return rel;
  }

  removeElement(id) {
    this.elements.delete(id);
    for (const [rid, rel] of [...this.relationships]) {
      if (rel.source === id || rel.target === id) this.relationships.delete(rid);
    }
  }

  removeRelationship(id) {
    this.relationships.delete(id);
  }

  clear() {
    this.elements.clear();
    this.relationships.clear();
    this.render();
  }

  toJSON() {
    return {
      version: 1,
      width: this.options.width,
      height: this.options.height,
      elements: [...this.elements.values()],
      relationships: [...this.relationships.values()]
    };
  }

  fromJSON(data) {
    this.elements.clear();
    this.relationships.clear();
    if (data.width) this.options.width = data.width;
    if (data.height) this.options.height = data.height;
    for (const e of data.elements ?? []) this.addElement(e);
    for (const r of data.relationships ?? []) this.addRelationship(r);
    this._resizeSvg();
    this.render();
  }

  saveToStorage(key = this.options.storageKey) {
    localStorage.setItem(key, JSON.stringify(this.toJSON()));
    return key;
  }

  loadFromStorage(key = this.options.storageKey) {
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    this.fromJSON(JSON.parse(raw));
    return true;
  }

  download(filename = "archimate-view.json") {
    const blob = new Blob([JSON.stringify(this.toJSON(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async loadFromFile(file) {
    const text = await file.text();
    this.fromJSON(JSON.parse(text));
  }

  render() {
    this._routed = this.router.route(this.elements, this.relationships);
    this._draw();
    this._emit();
  }

  reroute() {
    this._routed = this.router.route(this.elements, this.relationships);
    this._drawConnectors();
    this._emit();
  }

  onChange(fn) {
    this._onChange = fn;
  }

  _emit() {
    if (this._onChange) this._onChange(this.toJSON());
  }

  _buildShell() {
    this.container.classList.add("am-root");
    this.container.innerHTML = "";

    this.svg = el("svg", {
      class: "am-svg",
      width: "100%",
      height: "100%",
      viewBox: `0 0 ${this.options.width} ${this.options.height}`
    });

    const defs = el("defs", {}, [
      ...this._markers(),
      el("pattern", { id: "am-grid", width: 20, height: 20, patternUnits: "userSpaceOnUse" }, [
        el("path", {
          d: "M 20 0 L 0 0 0 20",
          fill: "none",
          stroke: "#e6e8ee",
          "stroke-width": "0.6"
        })
      ])
    ]);

    this.grid = el("rect", {
      class: "am-grid",
      x: 0,
      y: 0,
      width: this.options.width,
      height: this.options.height,
      fill: "url(#am-grid)"
    });
    this.layerConnectors = el("g", { class: "am-connectors" });
    this.layerElements = el("g", { class: "am-elements" });

    this.svg.append(defs, this.grid, this.layerConnectors, this.layerElements);
    this.container.appendChild(this.svg);
  }

  _resizeSvg() {
    this.svg.setAttribute("viewBox", `0 0 ${this.options.width} ${this.options.height}`);
    this.grid.setAttribute("width", this.options.width);
    this.grid.setAttribute("height", this.options.height);
  }

  _markers() {
    const mk = (id, d, fill, stroke = "#333") =>
      el(
        "marker",
        {
          id,
          viewBox: "0 0 12 12",
          refX: "10",
          refY: "6",
          markerWidth: "10",
          markerHeight: "10",
          orient: "auto"
        },
        [el("path", { d, fill, stroke, "stroke-width": "1" })]
      );

    const start = (id, d, fill) =>
      el(
        "marker",
        {
          id,
          viewBox: "0 0 14 12",
          refX: "2",
          refY: "6",
          markerWidth: "12",
          markerHeight: "10",
          orient: "auto"
        },
        [el("path", { d, fill, stroke: "#333", "stroke-width": "1" })]
      );

    return [
      mk("am-arrow-open", "M1,1 L11,6 L1,11", "none"),
      mk("am-arrow-filled", "M1,1 L11,6 L1,11 Z", "#333"),
      mk("am-triangle-open", "M1,1 L11,6 L1,11 Z", "white"),
      start("am-diamond-filled", "M1,6 L7,1 L13,6 L7,11 Z", "#333"),
      start("am-diamond-open", "M1,6 L7,1 L13,6 L7,11 Z", "white"),
      start("am-dot", "M2,6 a4,4 0 1,0 8,0 a4,4 0 1,0 -8,0", "#333")
    ];
  }

  _draw() {
    this._drawConnectors();
    this._drawElements();
  }

  _drawConnectors() {
    this.layerConnectors.replaceChildren();
    for (const r of this._routed) {
      const style = relationshipStyle(r.type);
      const d = r.points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      const g = el("g", { class: "am-rel", "data-id": r.id });
      const path = el("path", {
        d,
        fill: "none",
        stroke: style.stroke,
        "stroke-width": "1.6",
        "stroke-dasharray": style.dash || null,
        "marker-start": style.start ? `url(#am-${style.start})` : null,
        "marker-end": style.end ? `url(#am-${style.end})` : null,
        "pointer-events": "none"
      });
      g.appendChild(path);

      if (r.label) {
        const lp = r.labelPos;
        const label = el("g", { class: "am-rel-label", transform: `translate(${lp.x},${lp.y})` });
        const text = el("text", {
          "text-anchor": "middle",
          "dominant-baseline": "middle",
          class: "am-rel-text",
          textContent: r.label
        });
        label.append(el("rect", { class: "am-rel-label-bg", x: -4, y: -8, width: 8, height: 14, rx: 2 }), text);
        g.appendChild(label);
        requestAnimationFrame(() => {
          const bbox = text.getBBox();
          const bg = label.querySelector("rect");
          bg.setAttribute("x", String(bbox.x - 4));
          bg.setAttribute("y", String(bbox.y - 2));
          bg.setAttribute("width", String(bbox.width + 8));
          bg.setAttribute("height", String(bbox.height + 4));
        });
      }
      this.layerConnectors.appendChild(g);
    }
  }

  _drawElements() {
    this.layerElements.replaceChildren();
    for (const node of this.elements.values()) {
      this.layerElements.appendChild(this._elementGroup(node));
    }
  }

  _elementGroup(node) {
    const layer = layerStyle(node.type);
    const def = elementDefaults(node.type);
    const g = el("g", {
      class: "am-element",
      "data-id": node.id,
      transform: `translate(${node.x},${node.y})`
    });

    const body = this._shape(def.shape, node.width, node.height, layer);
    body.setAttribute("class", "am-body");
    g.appendChild(body);

    const deco = this._decoration(def.shape, node.width, layer);
    if (deco) g.appendChild(deco);

    const lines = wrapLabel(node.name);
    const startY = node.height / 2 - ((lines.length - 1) * 12) / 2 + 2;
    lines.forEach((line, i) => {
      g.appendChild(
        el("text", {
          class: "am-label",
          x: node.width / 2,
          y: startY + i * 13,
          "text-anchor": "middle",
          "dominant-baseline": "middle",
          textContent: line
        })
      );
    });

    g.appendChild(
      el("text", {
        class: "am-type",
        x: 8,
        y: 12,
        textContent: labelForType(node.type)
      })
    );

    g.addEventListener("pointerdown", (ev) => this._onPointerDown(ev, node));
    return g;
  }

  _shape(shape, w, h, layer) {
    const common = { fill: layer.fill, stroke: layer.stroke, "stroke-width": "1.4" };
    if (shape === "chevron") {
      const n = 16;
      return el("polygon", {
        ...common,
        points: `0,0 ${w - n},0 ${w},${h / 2} ${w - n},${h} 0,${h} ${n},${h / 2}`
      });
    }
    if (shape === "event") {
      const n = 14;
      return el("polygon", {
        ...common,
        points: `${n},0 ${w},0 ${w},${h} ${n},${h} 0,${h / 2}`
      });
    }
    if (shape === "service") {
      return el("rect", { ...common, x: 0, y: 0, width: w, height: h, rx: h / 2, ry: h / 2 });
    }
    if (shape === "rounded") {
      return el("rect", { ...common, x: 0, y: 0, width: w, height: h, rx: 12, ry: 12 });
    }
    if (shape === "object") {
      const g = el("g");
      g.append(
        el("rect", { ...common, x: 0, y: 0, width: w, height: h, rx: 2 }),
        el("path", { d: `M0,10 H${w}`, fill: "none", stroke: layer.stroke, "stroke-width": "1.2" })
      );
      return g;
    }
    if (shape === "interface") {
      const g = el("g");
      g.append(
        el("rect", { ...common, x: 14, y: 0, width: w - 14, height: h, rx: 4 }),
        el("circle", { cx: 8, cy: h / 2, r: 8, fill: layer.fill, stroke: layer.stroke, "stroke-width": "1.4" })
      );
      return g;
    }
    if (shape === "group") {
      return el("rect", {
        ...common,
        x: 0,
        y: 0,
        width: w,
        height: h,
        rx: 4,
        fill: "none",
        "stroke-dasharray": "5 4"
      });
    }
    return el("rect", { ...common, x: 0, y: 0, width: w, height: h, rx: 3 });
  }

  _decoration(shape, w, layer) {
    const x = w - 18;
    const y = 8;
    const s = layer.stroke;
    if (shape === "component") {
      return el("g", { transform: `translate(${x - 6},${y})` }, [
        el("rect", { x: 4, y: 0, width: 12, height: 14, fill: "none", stroke: s, "stroke-width": "1.1" }),
        el("rect", { x: 0, y: 2, width: 8, height: 4, fill: "white", stroke: s, "stroke-width": "1.1" }),
        el("rect", { x: 0, y: 8, width: 8, height: 4, fill: "white", stroke: s, "stroke-width": "1.1" })
      ]);
    }
    if (shape === "actor") {
      return el("g", { transform: `translate(${x},${y})`, fill: "none", stroke: s, "stroke-width": "1.1" }, [
        el("circle", { cx: 5, cy: 3, r: 2.4 }),
        el("path", { d: "M5,5.4 V11 M2,7.5 H8 M3,11 L5,8 L7,11" })
      ]);
    }
    if (shape === "role") {
      return el("g", { transform: `translate(${x},${y})`, fill: "none", stroke: s, "stroke-width": "1.1" }, [
        el("circle", { cx: 3, cy: 6, r: 3.2 }),
        el("path", { d: "M6.2,6 a5.2,5.2 0 1,1 0,0.01" })
      ]);
    }
    if (shape === "node") {
      return el("g", { transform: `translate(${x - 2},${y})`, fill: "none", stroke: s, "stroke-width": "1.1" }, [
        el("path", { d: "M2,4 H14 V14 H2 Z M2,4 L6,1 H16 L14,4 M14,4 L16,1 M16,1 V11 L14,14" })
      ]);
    }
    return null;
  }

  _bind() {
    this._move = (ev) => this._onPointerMove(ev);
    this._up = (ev) => this._onPointerUp(ev);
    window.addEventListener("pointermove", this._move);
    window.addEventListener("pointerup", this._up);
  }

  _onPointerDown(ev, node) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const pt = this._svgPoint(ev);
    this._drag = {
      id: node.id,
      dx: pt.x - node.x,
      dy: pt.y - node.y,
      pointerId: ev.pointerId
    };
    ev.currentTarget.classList.add("is-dragging");
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
  }

  _onPointerMove(ev) {
    if (!this._drag) return;
    const node = this.elements.get(this._drag.id);
    if (!node) return;
    const pt = this._svgPoint(ev);
    node.x = Math.round((pt.x - this._drag.dx) / 4) * 4;
    node.y = Math.round((pt.y - this._drag.dy) / 4) * 4;
    node.x = Math.max(8, Math.min(this.options.width - node.width - 8, node.x));
    node.y = Math.max(8, Math.min(this.options.height - node.height - 8, node.y));

    const g = this.layerElements.querySelector(`[data-id="${node.id}"]`);
    if (g) g.setAttribute("transform", `translate(${node.x},${node.y})`);

    if (!this._drag.raf) {
      this._drag.raf = requestAnimationFrame(() => {
        if (this._drag) this._drag.raf = 0;
        this.reroute();
      });
    }
  }

  _onPointerUp() {
    if (!this._drag) return;
    const g = this.layerElements.querySelector(`[data-id="${this._drag.id}"]`);
    g?.classList.remove("is-dragging");
    if (this._drag.raf) cancelAnimationFrame(this._drag.raf);
    this._drag = null;
    this.render();
    this.saveToStorage();
  }

  _svgPoint(ev) {
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return { x: ev.clientX, y: ev.clientY };
    const p = this.svg.createSVGPoint();
    p.x = ev.clientX;
    p.y = ev.clientY;
    const m = p.matrixTransform(ctm.inverse());
    return { x: m.x, y: m.y };
  }
}

export { ELEMENT_TYPES, LAYERS };
