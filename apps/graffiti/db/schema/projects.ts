import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { index, integer, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { estates } from "./estates";
import { vendors } from "./vendors";

/** A job whose issues belong together, such as a repainting. The people of every vendor on it see all of them. */
export const projects = pgTable(
  "Project",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("project")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    createdById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    // Only takes it out of the projects to choose from. Its vendors still see it.
    closedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    // For an issue's project to be of its own estate.
    unique("Project_id_estateId_key").on(t.id, t.estateId),
    index("Project_estateId_idx").on(t.estateId),
  ],
);

/** A vendor on a project, whose people see every issue in it until `endedAt`. */
export const projectVendors = pgTable(
  "ProjectVendor",
  {
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade", onUpdate: "cascade" }),
    vendorId: text()
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade", onUpdate: "cascade" }),
    addedAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    addedById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    endedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.vendorId] }),
    index("ProjectVendor_vendorId_idx").on(t.vendorId),
  ],
);
