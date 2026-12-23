/**
 * The company directory's two services, as every app that reads people and teams reaches them:
 * where each lives, which Access team is in front of it, who sees what, and what connecting it
 * shows. An app adds its own look and status to each (Graffiti's `src/shared/services/`) and
 * derives its `createAccess` entry from it, so both apps call the same origins the same way.
 */
/** People, the employee directory: profiles, managers, photos. */
export declare const PEOPLE_SERVICE: {
  readonly id: "people";
  readonly name: "People";
  readonly description: "The employee directory: profiles, managers, and org charts.";
  readonly origin: "https://people.example.com";
  readonly permissions: "access-only";
  readonly reach: {
    readonly kind: "access";
    readonly team: "example";
    readonly userConnect: true;
    readonly connectPrompt: "Connect People to view employee profiles.";
    readonly unlocks: "Profiles and org charts";
  };
};
/** Backstage, the software catalog: teams, their members and leads, and what they own. */
export declare const BACKSTAGE_SERVICE: {
  readonly id: "backstage";
  readonly name: "Backstage";
  readonly description: "The software catalog: teams, services, systems, owners, and TechDocs.";
  readonly origin: "https://backstage.example.com";
  readonly permissions: "access-only";
  readonly reach: {
    readonly kind: "access";
    readonly team: "example";
    readonly userConnect: true;
    readonly connectPrompt: "Connect Backstage to view the software catalog.";
    readonly unlocks: "Software catalog";
  };
};
