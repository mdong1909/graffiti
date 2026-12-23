// @ts-check
// Plain JS with JSDoc types: apps derive their Access service lists from these, and those lists
// reach `vite.config.ts`, which Node loads and which won't strip types from files under
// node_modules.

/**
 * The company directory's two services, as every app that reads people and teams reaches them:
 * where each lives, which Access team is in front of it, who sees what, and what connecting it
 * shows. An app adds its own look and status to each (Graffiti's `src/shared/services/`) and
 * derives its `createAccess` entry from it, so both apps call the same origins the same way.
 */

/** People, the employee directory: profiles, managers, photos. */
export const PEOPLE_SERVICE = /** @type {const} */ ({
  id: "people",
  name: "People",
  description: "The employee directory: profiles, managers, and org charts.",
  origin: "https://people.example.com",
  // Everyone who passes its Access check sees the same answers.
  permissions: "access-only",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect People to view employee profiles.",
    unlocks: "Profiles and org charts",
  },
});

/** Backstage, the software catalog: teams, their members and leads, and what they own. */
export const BACKSTAGE_SERVICE = /** @type {const} */ ({
  id: "backstage",
  name: "Backstage",
  description: "The software catalog: teams, services, systems, owners, and TechDocs.",
  origin: "https://backstage.example.com",
  // Everyone who passes its Access check sees the same answers.
  permissions: "access-only",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Backstage to view the software catalog.",
    unlocks: "Software catalog",
  },
});
