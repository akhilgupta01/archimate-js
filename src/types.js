/** ArchiMate 3.x layers, element types, and relationship styles. */

export const LAYERS = {
  motivation: { id: "motivation", label: "Motivation", fill: "#CCCCFF", stroke: "#5C5C99" },
  strategy: { id: "strategy", label: "Strategy", fill: "#F5DEAA", stroke: "#9A7B2F" },
  business: { id: "business", label: "Business", fill: "#FFFFB5", stroke: "#B5B55A" },
  application: { id: "application", label: "Application", fill: "#B5FFFF", stroke: "#5A9A9A" },
  technology: { id: "technology", label: "Technology", fill: "#C9F5C9", stroke: "#5A9A5A" },
  physical: { id: "physical", label: "Physical", fill: "#C9E7C9", stroke: "#4E7A4E" },
  implementation: { id: "implementation", label: "Implementation & Migration", fill: "#FFE0E0", stroke: "#C08080" },
  composite: { id: "composite", label: "Composite", fill: "#FFFFFF", stroke: "#888888" }
};

const E = (layer, shape, w = 150, h = 64) => ({ layer, shape, width: w, height: h });

export const ELEMENT_TYPES = {
  // Motivation
  stakeholder: E("motivation", "role"),
  driver: E("motivation", "box"),
  assessment: E("motivation", "box"),
  goal: E("motivation", "box"),
  outcome: E("motivation", "box"),
  principle: E("motivation", "box"),
  requirement: E("motivation", "box"),
  constraint: E("motivation", "box"),
  meaning: E("motivation", "box"),
  value: E("motivation", "box"),

  // Strategy
  resource: E("strategy", "box"),
  capability: E("strategy", "rounded"),
  "value-stream": E("strategy", "chevron"),
  "course-of-action": E("strategy", "box"),

  // Business
  "business-actor": E("business", "actor"),
  "business-role": E("business", "role"),
  "business-collaboration": E("business", "box"),
  "business-interface": E("business", "interface"),
  "business-process": E("business", "chevron"),
  "business-function": E("business", "rounded"),
  "business-interaction": E("business", "rounded"),
  "business-event": E("business", "event"),
  "business-service": E("business", "service"),
  "business-object": E("business", "object"),
  contract: E("business", "object"),
  representation: E("business", "object"),
  product: E("business", "box"),

  // Application
  "application-component": E("application", "component"),
  "application-collaboration": E("application", "box"),
  "application-interface": E("application", "interface"),
  "application-function": E("application", "rounded"),
  "application-interaction": E("application", "rounded"),
  "application-process": E("application", "chevron"),
  "application-event": E("application", "event"),
  "application-service": E("application", "service"),
  "data-object": E("application", "object"),

  // Technology
  node: E("technology", "node"),
  device: E("technology", "node"),
  "system-software": E("technology", "box"),
  "technology-collaboration": E("technology", "box"),
  "technology-interface": E("technology", "interface"),
  path: E("technology", "box"),
  "communication-network": E("technology", "box"),
  "technology-function": E("technology", "rounded"),
  "technology-process": E("technology", "chevron"),
  "technology-interaction": E("technology", "rounded"),
  "technology-event": E("technology", "event"),
  "technology-service": E("technology", "service"),
  artifact: E("technology", "object"),

  // Physical
  equipment: E("physical", "node"),
  facility: E("physical", "node"),
  "distribution-network": E("physical", "box"),
  material: E("physical", "object"),

  // Implementation
  "work-package": E("implementation", "chevron"),
  deliverable: E("implementation", "object"),
  "implementation-event": E("implementation", "event"),
  plateau: E("implementation", "box"),
  gap: E("implementation", "box"),

  // Composite
  grouping: E("composite", "group", 220, 140),
  location: E("composite", "box")
};

export const RELATIONSHIP_TYPES = {
  composition: {
    stroke: "#333",
    dash: null,
    start: "diamond-filled",
    end: null
  },
  aggregation: {
    stroke: "#333",
    dash: null,
    start: "diamond-open",
    end: null
  },
  assignment: {
    stroke: "#333",
    dash: null,
    start: "dot",
    end: "arrow-open"
  },
  realization: {
    stroke: "#333",
    dash: "6 4",
    start: null,
    end: "triangle-open"
  },
  serving: {
    stroke: "#333",
    dash: null,
    start: null,
    end: "arrow-open"
  },
  access: {
    stroke: "#333",
    dash: "5 4",
    start: null,
    end: "arrow-open"
  },
  influence: {
    stroke: "#555",
    dash: "2 4",
    start: null,
    end: "arrow-open"
  },
  triggering: {
    stroke: "#333",
    dash: null,
    start: null,
    end: "arrow-filled"
  },
  flow: {
    stroke: "#333",
    dash: "6 4",
    start: null,
    end: "arrow-filled"
  },
  specialization: {
    stroke: "#333",
    dash: null,
    start: null,
    end: "triangle-open"
  },
  association: {
    stroke: "#444",
    dash: null,
    start: null,
    end: null
  }
};

export function layerOf(type) {
  return ELEMENT_TYPES[type]?.layer ?? "application";
}

export function layerStyle(type) {
  return LAYERS[layerOf(type)] ?? LAYERS.application;
}

export function elementDefaults(type) {
  return ELEMENT_TYPES[type] ?? ELEMENT_TYPES["application-component"];
}

export function relationshipStyle(type) {
  return RELATIONSHIP_TYPES[type] ?? RELATIONSHIP_TYPES.association;
}

export function labelForType(type) {
  return String(type)
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
