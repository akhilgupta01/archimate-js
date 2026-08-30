export function sampleDiagram() {
  return {
    version: 1,
    width: 1400,
    height: 900,
    elements: [
      { id: "goal", name: "Increase conversion", type: "goal", x: 48, y: 36, width: 168, height: 56 },
      { id: "customer", name: "Customer", type: "business-actor", x: 48, y: 168, width: 150, height: 64 },
      { id: "place-order", name: "Place order", type: "business-process", x: 320, y: 168, width: 168, height: 64 },
      { id: "order-svc", name: "Order service", type: "business-service", x: 620, y: 172, width: 168, height: 56 },
      { id: "app-svc", name: "Order app service", type: "application-service", x: 620, y: 320, width: 176, height: 56 },
      { id: "crm", name: "CRM", type: "application-component", x: 48, y: 420, width: 150, height: 70 },
      { id: "order-app", name: "Order application", type: "application-component", x: 320, y: 420, width: 176, height: 70 },
      { id: "order-data", name: "Order data", type: "data-object", x: 620, y: 424, width: 160, height: 64 },
      { id: "app-server", name: "Application server", type: "node", x: 300, y: 620, width: 188, height: 70 },
      { id: "db", name: "Database cluster", type: "system-software", x: 620, y: 620, width: 176, height: 70 },
      { id: "wp", name: "Release 2.1", type: "work-package", x: 920, y: 168, width: 168, height: 64 },
      { id: "deliverable", name: "Order API", type: "deliverable", x: 920, y: 420, width: 160, height: 64 }
    ],
    relationships: [
      { id: "r1", type: "influence", source: "goal", target: "place-order", label: "motivates" },
      { id: "r2", type: "assignment", source: "customer", target: "place-order", label: "" },
      { id: "r3", type: "triggering", source: "place-order", target: "order-svc", label: "" },
      { id: "r4", type: "serving", source: "order-svc", target: "customer", label: "serves" },
      { id: "r5", type: "realization", source: "app-svc", target: "order-svc", label: "realizes" },
      { id: "r6", type: "serving", source: "order-app", target: "app-svc", label: "" },
      { id: "r7", type: "serving", source: "crm", target: "order-app", label: "customer data" },
      { id: "r8", type: "access", source: "order-app", target: "order-data", label: "R/W" },
      { id: "r9", type: "assignment", source: "app-server", target: "order-app", label: "" },
      { id: "r10", type: "assignment", source: "db", target: "order-data", label: "" },
      { id: "r11", type: "serving", source: "db", target: "app-server", label: "" },
      { id: "r12", type: "realization", source: "wp", target: "app-svc", label: "" },
      { id: "r13", type: "realization", source: "deliverable", target: "order-app", label: "" },
      { id: "r14", type: "composition", source: "wp", target: "deliverable", label: "" }
    ]
  };
}
