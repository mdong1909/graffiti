import { parseMapFile } from "@graffiti/shared/estate-map/map-file.ts";

/** The server only saves a map that passes the same checks, so one that can't be read is a fault. */
export const readSavedMap = (file: string) => {
  const { estate, problems } = parseMapFile(file);

  if (!estate) {
    throw new Error(`The saved map can't be read: ${problems[0]}`);
  }

  return estate;
};
