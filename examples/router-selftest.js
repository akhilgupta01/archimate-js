import { ManhattanRouter } from "../src/router.js";

const router = new ManhattanRouter();
const elements = new Map([
  ["a", { id: "a", x: 40, y: 40, width: 140, height: 64 }],
  ["b", { id: "b", x: 420, y: 40, width: 140, height: 64 }],
  ["c", { id: "c", x: 220, y: 200, width: 140, height: 64 }]
]);
const relationships = new Map([
  ["r1", { id: "r1", type: "serving", source: "a", target: "b", label: "ab" }],
  ["r2", { id: "r2", type: "access", source: "a", target: "c", label: "ac" }],
  ["r3", { id: "r3", type: "flow", source: "b", target: "c", label: "bc" }]
]);

const routed = router.route(elements, relationships);
if (routed.length !== 3) throw new Error(`expected 3 routes, got ${routed.length}`);

for (const r of routed) {
  if (r.points.length < 2) throw new Error(`${r.id} has no points`);
  for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1];
    const b = r.points[i];
    const ortho = Math.abs(a.x - b.x) < 0.8 || Math.abs(a.y - b.y) < 0.8;
    if (!ortho) throw new Error(`${r.id} is not orthogonal at ${i}`);
  }
  if (!r.labelPos) throw new Error(`${r.id} missing labelPos`);
}

console.log("router ok", routed.map((r) => `${r.id}:${r.points.length}pts`));
