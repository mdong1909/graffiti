// Generated from each service's `name`, `icon`, and `color` by `vpr services`. Don't edit: change a definition and run it again.

import { simpleIcon } from "@graffiti/ui/simpleIcon";
import {
  CastleTurretIcon,
  ChartLineUpIcon,
  ClockCounterClockwiseIcon,
  DiscordLogoIcon,
  FileCodeIcon,
  GithubLogoIcon,
  GitlabLogoIcon,
  KeyIcon,
  PlugsConnectedIcon,
  RocketLaunchIcon,
  SirenIcon,
  UserIcon,
} from "@phosphor-icons/react";
import {
  siBackstage,
  siConfluence,
  siGooglecalendar,
  siGooglechat,
  siGrafana,
  siJira,
  siPagerduty,
  siSentry,
} from "simple-icons";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import type { ServiceLook } from "./serviceLook.ts";

export const SERVICE_LOOKS: Record<ServiceId, ServiceLook> = {
  people: { name: "People", icon: UserIcon, color: "blue" },
  backstage: { name: "Backstage", icon: simpleIcon(siBackstage), color: "teal" },
  confluence: { name: "Confluence", icon: simpleIcon(siConfluence), color: "blue" },
  jira: { name: "Jira", icon: simpleIcon(siJira), color: "indigo" },
  karma: { name: "Karma", icon: SirenIcon, color: "orange" },
  thanos: { name: "Thanos", icon: ChartLineUpIcon, color: "teal" },
  grafana: { name: "Grafana", icon: simpleIcon(siGrafana), color: "yellow" },
  sentry: { name: "Sentry", icon: simpleIcon(siSentry), color: "plum" },
  sourcebot: { name: "Sourcebot", icon: FileCodeIcon, color: "red" },
  releaseManager: { name: "Release Manager", icon: RocketLaunchIcon, color: "grape" },
  changelog: { name: "Changelog", icon: ClockCounterClockwiseIcon, color: "grape" },
  github: { name: "GitHub", icon: GithubLogoIcon, color: "green" },
  gitlab: { name: "GitLab", icon: GitlabLogoIcon, color: "orange" },
  discord: { name: "Discord", icon: DiscordLogoIcon, color: "blue" },
  "mcp-portal": { name: "MCP portal", icon: PlugsConnectedIcon, color: "violet" },
  "google-calendar": { name: "Google Calendar", icon: simpleIcon(siGooglecalendar), color: "blue" },
  "google-chat": { name: "Google Chat", icon: simpleIcon(siGooglechat), color: "green" },
  opal: { name: "Opal", icon: KeyIcon, color: "teal" },
  pagerduty: { name: "PagerDuty", icon: simpleIcon(siPagerduty), color: "green" },
  bastion: { name: "Bastion", icon: CastleTurretIcon, color: "grape" },
};
