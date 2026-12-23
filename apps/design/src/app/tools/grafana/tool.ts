import { ChartLineIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";

/**
 * Grafana's dashboards in the search box. Not a tool people open: it has no page, so it stays
 * out of the sidebar, All tools, and the homepage, and exists for its search source. Services
 * link to their own dashboards from their pages.
 */
export default defineTool({
  name: () => "Grafana",
  description: () =>
    fbs(
      "The company’s Grafana dashboards.",
      "Description of the Grafana tool, shown with its dashboards in search",
    ),
  icon: ChartLineIcon,
  category: "production",
  services: ["grafana"],
  color: "orange",
  sidebar: "hidden",
  search: {
    label: () => fbs("Dashboards", "Heading over Grafana dashboards in search results"),
    noun: () => fbs("Dashboard", "What one Grafana dashboard in search results is called"),
    kind: "dashboard",
    services: ["grafana"],
  },
});
