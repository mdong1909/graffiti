import { accessServiceEnvKeys } from "@graffiti/shared/cloudflare-access/index.ts";

/*
 * Writes the files generated from the service definitions. `generated.test.ts` compares each
 * with what's checked in and `vpr services` rewrites them (Vitest's file snapshots), so a
 * definition can't change without them.
 */
import type { ServiceDefinition } from "./define.ts";

const HEADER = (from: string) =>
  `// Generated from ${from} by \`vpr services\`. Don't edit: change a definition and run it again.\n`;

/** Definitions in the order they're listed everywhere: by `order`, then id. */
export function orderServices<T extends ServiceDefinition>(
  definitions: ReadonlyArray<T>,
): Array<T> {
  return [...definitions].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/** `mcp-portal` → `mcpPortal`: a definition's import name. */
export function serviceIdentifier(id: string): string {
  return id.replaceAll(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function quote(value: string): string {
  return JSON.stringify(value);
}

/** An object key as the formatter writes it: quoted only when it has to be. */
function key(id: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(id) ? id : quote(id);
}

/** `id: value`, or the shorthand when they're the same, as lint wants. */
function entry(id: string, value: string): string {
  return key(id) === value ? value : `${key(id)}: ${value}`;
}

/** A named import on one line when it fits the formatter's width, one name a line when not. */
function namedImport(names: ReadonlyArray<string>, from: string): string {
  const line = `import { ${names.join(", ")} } from ${quote(from)};`;
  return line.length <= 100
    ? line
    : [`import {`, ...names.map((name) => `  ${name},`), `} from ${quote(from)};`].join("\n");
}

function name(service: ServiceDefinition): string {
  return serviceIdentifier(service.id);
}

/** `src/shared/services/index.generated.ts`: the registry, and what each consumer takes from it. */
export function registrySource(definitions: ReadonlyArray<ServiceDefinition>): string {
  const ordered = orderServices(definitions);
  const access = ordered.filter((service) => service.reach.kind === "access");
  const connections = ordered.filter((service) => service.reach.kind === "connection");
  const statused = ordered.filter((service) => service.status);
  const lines = [
    HEADER("src/shared/services/*.service.ts"),
    `import { accessEntry, connectionEntry, serviceStatusEntry } from "./derive.ts";`,
    ...ordered.map((service) => `import ${name(service)} from "./${service.id}.service.ts";`),
    "",
    "/** Every service, by id, in the order they're listed. */",
    "export const SERVICES = {",
    ...ordered.map((service) => `  ${entry(service.id, name(service))},`),
    "} as const;",
    "",
    "export type ServiceId = keyof typeof SERVICES;",
    "",
    "export const SERVICE_IDS = [",
    ...ordered.map((service) => `  ${quote(service.id)},`),
    "] as const satisfies ReadonlyArray<ServiceId>;",
    "",
    "/** Services behind Access, as `@graffiti/shared/cloudflare-access/index.ts` takes them (`access-services.ts`). */",
    "export const ACCESS_SERVICE_ENTRIES = {",
    ...access.map((service) => {
      const keys = accessServiceEnvKeys(service.id);
      return [
        `  ${key(service.id)}: accessEntry(${name(service)}, {`,
        `    devEnvKey: ${quote(keys.devEnvKey)},`,
        `    serviceTokenEnv: {`,
        `      clientId: ${quote(keys.serviceTokenEnv.clientId)},`,
        `      clientSecret: ${quote(keys.serviceTokenEnv.clientSecret)},`,
        `    },`,
        `  }),`,
      ].join("\n");
    }),
    "};",
    "",
    "/** Accounts people connect through the provider's own sign-in (`connections.ts`). */",
    "export const CONNECTION_ENTRIES = {",
    ...connections.map((service) => `  ${key(service.id)}: connectionEntry(${name(service)}),`),
    "};",
    "",
    "/** Each service's origin, keyed as `ORIGINS` names it (`origins.ts`, which spreads these in). */",
    "export const SERVICE_ORIGINS = {",
    ...ordered.flatMap((service) =>
      service.origin ? [`  ${entry(name(service), `${name(service)}.origin`)},`] : [],
    ),
    "} as const;",
    "",
    "/** Services the status pill covers, after Graffiti itself (`service-status.ts`). */",
    "export const SERVICE_STATUS_ENTRIES = [",
    ...statused.map((service) => `  serviceStatusEntry(${name(service)}),`),
    "] as const;",
    "",
  ];
  return lines.join("\n");
}

/** `src/client/services/looks.generated.ts`: each service's name, icon (imported by name), and color. */
export function looksSource(definitions: ReadonlyArray<ServiceDefinition>): string {
  const ordered = orderServices(definitions);
  const phosphor = new Set<string>();
  const simple = new Set<string>();
  for (const { icon } of ordered) {
    if ("phosphor" in icon) {
      phosphor.add(icon.phosphor);
    } else {
      simple.add(icon.simple);
    }
  }
  return [
    HEADER("each service's `name`, `icon`, and `color`"),
    ...(phosphor.size > 0 ? [namedImport([...phosphor].sort(), "@phosphor-icons/react")] : []),
    ...(simple.size > 0
      ? [
          `import { simpleIcon } from "@graffiti/ui/simpleIcon.tsx";`,
          namedImport([...simple].sort(), "simple-icons"),
        ]
      : []),
    `import type { ServiceId } from "./index.generated.ts";`,
    `import type { ServiceLook } from "./serviceLook.ts";`,
    "",
    "export const SERVICE_LOOKS: Record<ServiceId, ServiceLook> = {",
    ...ordered.map(({ id, name, icon, color }) => {
      const drawn = "phosphor" in icon ? icon.phosphor : `simpleIcon(${icon.simple})`;
      return `  ${key(id)}: { name: ${quote(name)}, icon: ${drawn}, color: ${quote(color)} },`;
    }),
    "};",
    "",
  ].join("\n");
}

/** Every env key the services read, with what it holds, in the registry's order. */
export function serviceEnvKeys(
  definitions: ReadonlyArray<ServiceDefinition>,
): Array<{ key: string; service: string; about: string }> {
  return orderServices(definitions).flatMap((service) => {
    const { reach } = service;
    if (reach.kind === "access") {
      const keys = accessServiceEnvKeys(service.id);
      return [
        {
          key: keys.devEnvKey,
          service: service.name,
          about: "Dev only: the developer’s cloudflared token, which the dev server fills in.",
        },
        {
          key: keys.serviceTokenEnv.clientId,
          service: service.name,
          about: "An Access service token’s client id. With its secret, no one has to connect.",
        },
        {
          key: keys.serviceTokenEnv.clientSecret,
          service: service.name,
          about: "The same service token’s secret.",
        },
      ];
    }
    if (reach.kind === "connection") {
      return Object.entries(reach.env).map(([key, about]) => ({
        key,
        service: service.name,
        about,
      }));
    }
    return [];
  });
}

/** `src/server/service-env.generated.ts`: the env keys, spread into `env.ts`. */
export function envSource(definitions: ReadonlyArray<ServiceDefinition>): string {
  return [
    HEADER("each service's env keys"),
    `import { string } from "void/env";`,
    "",
    "export const SERVICE_ENV = {",
    ...serviceEnvKeys(definitions).flatMap(({ key, service, about }) => [
      `  /** ${service}: ${about.replaceAll("*/", "* /")} */`,
      `  ${key}: string().optional(),`,
    ]),
    "};",
    "",
  ].join("\n");
}
