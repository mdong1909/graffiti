import { defineFeedSource } from "../feed/defineFeedSource.ts";
import { ALERTS } from "./copy.ts";
import alertsTool from "./tool.ts";

/** Alert rules that started firing on a team's services, from Karma. */
export default defineFeedSource({
  id: "alerts",
  label: ALERTS,
  icon: alertsTool.icon,
  color: alertsTool.color,
  group: "Production",
  // Hundreds of rules fire across Cloudflare at any moment, too many for the company-wide feed,
  // and alerts belong to the services a team owns, not to anyone, so only a team's feed has them.
  offered: "team",
  read: "viewer",
  service: "karma",
});
