import { hideHosts } from "../../shared/demo-hosts.ts";
import type {
  ServiceDefinition,
  ServiceReach,
  ServiceRequirement,
} from "../../shared/services/define.ts";

/**
 * `text` with every private host swapped for a fictional one and the company named `company`.
 * Cloudflare Access keeps its name: it's a product the demo's company uses too.
 */
export function demoText(text: string, company: string): string {
  return hideHosts(text)
    .replaceAll(/\bCloudflare\b(?! Access)/g, company)
    .replaceAll(/\bcloudflare\b/g, company.split(" ")[0]?.toLowerCase() ?? company);
}

function demoReach(reach: ServiceReach, text: (value: string) => string): ServiceReach {
  switch (reach.kind) {
    case "access":
      return { ...reach, connectPrompt: text(reach.connectPrompt), unlocks: text(reach.unlocks) };
    case "connection": {
      const demo = {
        ...reach,
        connectPrompt: text(reach.connectPrompt),
        unlocks: text(reach.unlocks),
        env: Object.fromEntries(Object.entries(reach.env).map(([key, why]) => [key, text(why)])),
      };
      if (reach.homeDetail !== undefined) {
        demo.homeDetail = text(reach.homeDetail);
      }
      return demo;
    }
    case "via":
    case "none":
      return reach;
  }
}

/**
 * A service's definition as demo mode shows it: its copy through `demoText`, and no blockers or
 * coverage notes, which name real teams, tickets, and docs.
 */
export function demoServiceDefinition(
  definition: ServiceDefinition,
  company: string,
): ServiceDefinition {
  const text = (value: string) => demoText(value, company);
  const environment = (state: ServiceDefinition["local"]) => {
    const demo = { ...state };
    if (state.note !== undefined) {
      demo.note = text(state.note);
    }
    return demo;
  };
  const { blockers: _blockers, coverage: _coverage, requires, ...rest } = definition;
  const demo: ServiceDefinition = {
    ...rest,
    description: text(definition.description),
    reach: demoReach(definition.reach, text),
    production: environment(definition.production),
    local: environment(definition.local),
  };
  if (definition.origin !== undefined) {
    demo.origin = text(definition.origin);
  }
  if (definition.personMust !== undefined) {
    demo.personMust = text(definition.personMust);
  }
  if (definition.reads !== undefined) {
    demo.reads = text(definition.reads);
  }
  if (requires !== undefined) {
    demo.requires = {};
    for (const key of ["production", "local"] as const) {
      const requirement: ServiceRequirement | undefined = requires[key];
      if (requirement) {
        demo.requires[key] = { ...requirement, reason: text(requirement.reason) };
      }
    }
  }
  return demo;
}
