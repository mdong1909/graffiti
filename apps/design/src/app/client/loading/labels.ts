import { addWaitLabels } from "@graffiti/client/loading/wait.ts";

// Words for Graffiti's fields and types whose names don't read well split up, for loading
// messages ("Still loading reports and reporting line"). Imported once, by the root layout.
addWaitLabels([
  ["chain", "reporting line"],
  ["githubRepo", "GitHub repository"],
  ["docPage", "wiki page"],
  ["DocPage", "wiki page"],
  ["catalogEntity", "catalog entry"],
  ["CatalogEntity", "catalog entry"],
  // A wiki page's `entity` is the service its docs belong to.
  ["entity", "service"],
]);
