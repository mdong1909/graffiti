import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";

import { importMap } from "../../src/tools/map/import-map.server";

/** The made-up Kestrel Gardens, imported the way an admin would. */
export const seedMap = async (adminId: number) => {
  await importMap(adminId, JSON.stringify(exampleEstate));
};
