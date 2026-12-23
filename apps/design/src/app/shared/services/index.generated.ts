// Generated from src/shared/services/*.service.ts by `vpr services`. Don't edit: change a definition and run it again.

import backstage from "./backstage.service.ts";
import bastion from "./bastion.service.ts";
import changelog from "./changelog.service.ts";
import confluence from "./confluence.service.ts";
import { accessEntry, connectionEntry, serviceStatusEntry } from "./derive.ts";
import discord from "./discord.service.ts";
import github from "./github.service.ts";
import gitlab from "./gitlab.service.ts";
import googleCalendar from "./google-calendar.service.ts";
import googleChat from "./google-chat.service.ts";
import grafana from "./grafana.service.ts";
import jira from "./jira.service.ts";
import karma from "./karma.service.ts";
import mcpPortal from "./mcp-portal.service.ts";
import opal from "./opal.service.ts";
import pagerduty from "./pagerduty.service.ts";
import people from "./people.service.ts";
import releaseManager from "./releaseManager.service.ts";
import sentry from "./sentry.service.ts";
import sourcebot from "./sourcebot.service.ts";
import thanos from "./thanos.service.ts";

/** Every service, by id, in the order they're listed. */
export const SERVICES = {
  people,
  backstage,
  confluence,
  jira,
  karma,
  thanos,
  grafana,
  sentry,
  sourcebot,
  releaseManager,
  changelog,
  github,
  gitlab,
  discord,
  "mcp-portal": mcpPortal,
  "google-calendar": googleCalendar,
  "google-chat": googleChat,
  opal,
  pagerduty,
  bastion,
} as const;

export type ServiceId = keyof typeof SERVICES;

export const SERVICE_IDS = [
  "people",
  "backstage",
  "confluence",
  "jira",
  "karma",
  "thanos",
  "grafana",
  "sentry",
  "sourcebot",
  "releaseManager",
  "changelog",
  "github",
  "gitlab",
  "discord",
  "mcp-portal",
  "google-calendar",
  "google-chat",
  "opal",
  "pagerduty",
  "bastion",
] as const satisfies ReadonlyArray<ServiceId>;

/** Services behind Access, as `@graffiti/shared/cloudflare-access/index.ts` takes them (`access-services.ts`). */
export const ACCESS_SERVICE_ENTRIES = {
  people: accessEntry(people, {
    devEnvKey: "PEOPLE_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "PEOPLE_ACCESS_CLIENT_ID",
      clientSecret: "PEOPLE_ACCESS_CLIENT_SECRET",
    },
  }),
  backstage: accessEntry(backstage, {
    devEnvKey: "BACKSTAGE_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "BACKSTAGE_ACCESS_CLIENT_ID",
      clientSecret: "BACKSTAGE_ACCESS_CLIENT_SECRET",
    },
  }),
  confluence: accessEntry(confluence, {
    devEnvKey: "CONFLUENCE_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "CONFLUENCE_ACCESS_CLIENT_ID",
      clientSecret: "CONFLUENCE_ACCESS_CLIENT_SECRET",
    },
  }),
  jira: accessEntry(jira, {
    devEnvKey: "JIRA_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "JIRA_ACCESS_CLIENT_ID",
      clientSecret: "JIRA_ACCESS_CLIENT_SECRET",
    },
  }),
  karma: accessEntry(karma, {
    devEnvKey: "KARMA_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "KARMA_ACCESS_CLIENT_ID",
      clientSecret: "KARMA_ACCESS_CLIENT_SECRET",
    },
  }),
  thanos: accessEntry(thanos, {
    devEnvKey: "THANOS_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "THANOS_ACCESS_CLIENT_ID",
      clientSecret: "THANOS_ACCESS_CLIENT_SECRET",
    },
  }),
  grafana: accessEntry(grafana, {
    devEnvKey: "GRAFANA_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "GRAFANA_ACCESS_CLIENT_ID",
      clientSecret: "GRAFANA_ACCESS_CLIENT_SECRET",
    },
  }),
  sentry: accessEntry(sentry, {
    devEnvKey: "SENTRY_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "SENTRY_ACCESS_CLIENT_ID",
      clientSecret: "SENTRY_ACCESS_CLIENT_SECRET",
    },
  }),
  sourcebot: accessEntry(sourcebot, {
    devEnvKey: "SOURCEBOT_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "SOURCEBOT_ACCESS_CLIENT_ID",
      clientSecret: "SOURCEBOT_ACCESS_CLIENT_SECRET",
    },
  }),
  releaseManager: accessEntry(releaseManager, {
    devEnvKey: "RELEASE_MANAGER_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "RELEASE_MANAGER_ACCESS_CLIENT_ID",
      clientSecret: "RELEASE_MANAGER_ACCESS_CLIENT_SECRET",
    },
  }),
  changelog: accessEntry(changelog, {
    devEnvKey: "CHANGELOG_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "CHANGELOG_ACCESS_CLIENT_ID",
      clientSecret: "CHANGELOG_ACCESS_CLIENT_SECRET",
    },
  }),
  bastion: accessEntry(bastion, {
    devEnvKey: "BASTION_ACCESS_TOKEN",
    serviceTokenEnv: {
      clientId: "BASTION_ACCESS_CLIENT_ID",
      clientSecret: "BASTION_ACCESS_CLIENT_SECRET",
    },
  }),
};

/** Accounts people connect through the provider's own sign-in (`connections.ts`). */
export const CONNECTION_ENTRIES = {
  github: connectionEntry(github),
  gitlab: connectionEntry(gitlab),
  discord: connectionEntry(discord),
  "mcp-portal": connectionEntry(mcpPortal),
};

/** Each service's origin, keyed as `ORIGINS` names it (`origins.ts`, which spreads these in). */
export const SERVICE_ORIGINS = {
  people: people.origin,
  backstage: backstage.origin,
  confluence: confluence.origin,
  jira: jira.origin,
  karma: karma.origin,
  thanos: thanos.origin,
  grafana: grafana.origin,
  sentry: sentry.origin,
  sourcebot: sourcebot.origin,
  releaseManager: releaseManager.origin,
  changelog: changelog.origin,
  github: github.origin,
  gitlab: gitlab.origin,
  discord: discord.origin,
  mcpPortal: mcpPortal.origin,
  googleCalendar: googleCalendar.origin,
  googleChat: googleChat.origin,
  opal: opal.origin,
  bastion: bastion.origin,
} as const;

/** Services the status pill covers, after Graffiti itself (`service-status.ts`). */
export const SERVICE_STATUS_ENTRIES = [
  serviceStatusEntry(people),
  serviceStatusEntry(backstage),
  serviceStatusEntry(confluence),
  serviceStatusEntry(jira),
  serviceStatusEntry(karma),
  serviceStatusEntry(thanos),
  serviceStatusEntry(grafana),
  serviceStatusEntry(sentry),
  serviceStatusEntry(sourcebot),
  serviceStatusEntry(releaseManager),
  serviceStatusEntry(changelog),
  serviceStatusEntry(github),
  serviceStatusEntry(mcpPortal),
] as const;
