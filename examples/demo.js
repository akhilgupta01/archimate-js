import { ArchimateView, ELEMENT_TYPES, LAYERS, labelForType } from "../src/index.js";
import { sampleDiagram } from "./sample.js";

const view = new ArchimateView("#canvas", {
  width: 1400,
  height: 900,
  storageKey: "archimate-js-demo"
});

const status = document.querySelector("#status");
const fileInput = document.querySelector("#file");

function loadDemo() {
  view.fromJSON(sampleDiagram());
  view.saveToStorage();
  setStatus("Loaded sample view");
}

if (!view.loadFromStorage()) loadDemo();
else setStatus("Restored saved view");

document.querySelector("#save").addEventListener("click", () => {
  view.saveToStorage();
  view.download("archimate-view.json");
  setStatus("Saved JSON and browser storage");
});

document.querySelector("#load").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  await view.loadFromFile(file);
  view.saveToStorage();
  setStatus(`Loaded ${file.name}`);
  fileInput.value = "";
});

document.querySelector("#reset").addEventListener("click", () => {
  loadDemo();
});

view.onChange(() => setStatus("View updated — autosaved on drop"));

const palette = document.querySelector("#palette");
const grouped = {};
for (const [type, meta] of Object.entries(ELEMENT_TYPES)) {
  (grouped[meta.layer] ??= []).push(type);
}

for (const layer of Object.values(LAYERS)) {
  const types = grouped[layer.id];
  if (!types) continue;
  const section = document.createElement("section");
  section.className = "palette-layer";
  section.innerHTML = `<h3><span class="swatch" style="background:${layer.fill};border-color:${layer.stroke}"></span>${layer.label}</h3>`;
  const list = document.createElement("div");
  section.appendChild(list);
  for (const type of types) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = labelForType(type);
    btn.addEventListener("click", () => {
      const id = `${type}-${Math.random().toString(36).slice(2, 7)}`;
      view.addElement({
        id,
        type,
        name: labelForType(type),
        x: 40 + Math.random() * 200,
        y: 40 + Math.random() * 120
      });
      view.render();
      view.saveToStorage();
      setStatus(`Added ${labelForType(type)}`);
    });
    list.appendChild(btn);
  }
  palette.appendChild(section);
}

function setStatus(text) {
  status.textContent = text;
}

window.archimateView = view;
