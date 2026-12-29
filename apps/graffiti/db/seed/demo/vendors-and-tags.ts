import { changeTag } from "../../../src/server/search/record-tags";
import { logSearch } from "../../../src/server/search/search-logs";
import { getActiveMembership } from "../../../src/server/team/get-active-team";
import { createCategory } from "../../../src/tools/files/categories.server";
import { createVendor, setVendorArchived } from "../../../src/tools/vendors/change-vendor.server";
import { mergeVendors } from "../../../src/tools/vendors/merge-vendors.server";
import { setVendorLogo } from "../../../src/tools/vendors/vendor-logo.server";
import { assertFound } from "../utils";
import { findTagIds } from "./files";
import { REQUEST } from "./people";
import type { People, Person } from "./people";
import { drawBadge } from "./pictures";

/** Tags of the estate's own, with other names to find them by and a rule for the AI. */
export const addTags = async (admin: Person) => {
  await createCategory(admin.id, {
    name: "Swimming pool",
    aliases: ["Pool", "Jacuzzi"],
    description: "Anything about the pools, their pumps and filters, and the pool deck",
    filingRules: ["Any document about the pumps or filters in the pump room"],
    rulesEnabled: true,
  });
  await createCategory(admin.id, {
    name: "Renovation permits",
    description: "Applications from residents to renovate their homes, and the permits they got",
    filingRules: ["Any form a resident signed to start renovation work"],
    rulesEnabled: false,
  });
};

export const addVendors = async (estateId: number, { admin, marcus }: People) => {
  const pick = async (...names: Array<string>) => await findTagIds(estateId, names);

  const spotless = await createVendor(marcus.id, {
    name: "Spotless Example Cleaners",
    uen: "53312345X",
    categoryIds: await pick("Cleaning"),
    contacts: [
      {
        name: "Sam Example",
        role: "Owner",
        email: "sam@spotless.example.com",
        phone: "+65 6000 0002",
      },
      {
        name: "Night shift",
        role: "Supervisor on duty",
        email: "",
        phone: "+65 6000 0003",
      },
    ],
  });

  await setVendorLogo(marcus.id, {
    id: spotless,
    bytes: await drawBadge("SC", "#2b7a4b"),
  });

  await createVendor(marcus.id, {
    name: "Fresh Coat Example Painters",
    uen: "201155667D",
    categoryIds: await pick("Building repairs"),
    contacts: [
      {
        name: "Coral Example",
        role: "Project manager",
        email: "coral@freshcoat.example.com",
        phone: "",
      },
    ],
  });

  const old = await createVendor(admin.id, {
    name: "Last Year Example Guards",
    uen: null,
    categoryIds: await pick("Security"),
    contacts: [],
  });

  await setVendorArchived(
    admin.id,
    {
      id: old,
      isArchived: true,
    },
    REQUEST,
  );

  const kept = await createVendor(admin.id, {
    name: "Clearly Example Pools",
    uen: null,
    categoryIds: await pick("Swimming pool"),
    contacts: [],
  });
  const twice = await createVendor(admin.id, {
    name: "Clearly Pools (Example)",
    uen: null,
    categoryIds: [],
    contacts: [
      {
        name: "Finn Example",
        role: "Technician",
        email: "finn@clearly.example.com",
        phone: "",
      },
    ],
  });

  await mergeVendors(admin.id, {
    id: kept,
    mergedId: twice,
  });
};

/** Tags on what isn't a file: a tender, and a place on the map. */
export const tagRecords = async (estateId: number, person: Person, tenderId: string) => {
  const reader = assertFound(await getActiveMembership(person.id), "membership");
  const [security, pool] = await findTagIds(estateId, ["Security", "Swimming pool"]);

  // It would match "Cleaning" by its words alone.
  await changeTag(reader, {
    kind: "Tenders",
    recordId: tenderId,
    categoryId: security,
    applied: false,
  });
  await changeTag(reader, {
    kind: "Map",
    recordId: "pump-room",
    categoryId: pool,
    applied: true,
  });
};

/** What people looked for, for the owner to see what nobody finds. */
export const search = async (person: Person) => {
  for (const [query, resultCount] of [
    ["lift contract", 4],
    ["insurance", 1],
    ["parking label form", 0],
    ["parking label", 0],
    ["#Swimming pool", 3],
  ] as const) {
    await logSearch(person.id, { query, resultCount, picked: null });
  }
};
