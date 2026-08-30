# archimate-js

JavaScript library for interactive [ArchiMate](https://www.opengroup.org/archimate-forum/archimate-overview) views. Elements sit on the standard layers, connectors are **Manhattan / orthogonal** routes with obstacle avoidance, and dragging an element **re-routes** every attached relationship. The current view can be saved as JSON (download + `localStorage`).

## Features

- ArchiMate 3-style **layers** (Motivation, Strategy, Business, Application, Technology, Physical, Implementation & Migration, Composite)
- Common **element shapes** (component, process/chevron, service, event, interface, node, actor, object, …)
- Relationship types with ArchiMate markers: serving, realization, access, composition, aggregation, assignment, triggering, flow, specialization, influence, association
- Automatic **orthogonal routing**, **turn-minimizing A\***, **obstacle inflation**, **congestion** so parallel edges separate, and **lane spreading** so connectors do not sit on top of each other
- Relationship **labels** on the longest segment
- **Drag** elements; routes update live and again on drop
- **Save / load** JSON and automatic browser storage on drop

## Quick start

Serve the repo (ES modules) and open the demo:

```bash
python3 -m http.server 4173 --directory .
```

Then open [http://localhost:4173/examples/](http://localhost:4173/examples/).

## Library API

```html
<link rel="stylesheet" href="src/styles.css" />
<div id="canvas" style="height: 720px"></div>
<script type="module">
  import { ArchimateView } from "./src/index.js";

  const view = new ArchimateView("#canvas", {
    width: 1400,
    height: 900,
    storageKey: "my-archimate-view"
  });

  view.addElement({
    id: "crm",
    name: "CRM",
    type: "application-component",
    x: 80,
    y: 120
  });
  view.addElement({
    id: "portal",
    name: "Customer portal",
    type: "application-component",
    x: 360,
    y: 120
  });
  view.addRelationship({
    id: "r1",
    type: "serving",
    source: "crm",
    target: "portal",
    label: "customer data"
  });

  view.render();
</script>
```

### Persistence

```js
const data = view.toJSON();
view.fromJSON(data);
view.download("archimate-view.json");
await view.loadFromFile(file);
view.saveToStorage();       // localStorage
view.loadFromStorage();
```

Saved JSON shape:

```json
{
  "version": 1,
  "width": 1400,
  "height": 900,
  "elements": [{ "id": "crm", "name": "CRM", "type": "application-component", "x": 80, "y": 120, "width": 150, "height": 70 }],
  "relationships": [{ "id": "r1", "type": "serving", "source": "crm", "target": "portal", "label": "customer data" }]
}
```

### Element `type` values

Use kebab-case ArchiMate names, for example `business-actor`, `business-process`, `application-component`, `application-service`, `data-object`, `node`, `system-software`, `goal`, `work-package`. See `src/types.js` for the full list.

### Relationship `type` values

`composition` · `aggregation` · `assignment` · `realization` · `serving` · `access` · `influence` · `triggering` · `flow` · `specialization` · `association`

## Routing notes

Routes are axis-aligned polylines. The router:

1. Picks facing ports (N/E/S/W) on source and target
2. Runs grid A* around inflated element rectangles, with a turn penalty so paths stay neat
3. Raises cost on used cells so later connectors take a neighbouring lane
4. Spreads remaining overlapping mid-segments perpendicular to the run

Re-routing is incremental while dragging (connected edges update every frame) and a full pass runs on drop.
