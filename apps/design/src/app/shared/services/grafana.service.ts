import { defineService } from "./define.ts";

export default defineService({
  id: "grafana",
  name: "Grafana",
  icon: { simple: "siGrafana" },
  color: "yellow",
  order: 60,
  description: "The company’s dashboards.",
  origin: "https://grafana.example.com",
  permissions: "per-user",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    appSignIn: true,
    connectPrompt: "Connect Grafana to see your services’ dashboards.",
    unlocks: "Dashboards",
  },
  status: { components: ["Grafana"] },
  coverage: {
    activity:
      "Dashboard edits aren’t worth a line, and every Grafana API call waits on the service account token.",
  },
  reads: "Dashboard titles you can open",
  kept: { shortest: "standard", longest: "standard" },
  production: {
    state: "blocked",
    note: "Access lets Graffiti through, but Grafana then asks for a sign-in of its own.",
  },
  local: { state: "blocked", note: "For the same reason." },
});
