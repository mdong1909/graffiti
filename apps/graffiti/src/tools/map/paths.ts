import { ESTATE_SETTINGS_PATH } from "../../shared/estate-settings";

export const MAP_PATH = "/map";

/** The query parameter naming what the map opens on. */
export const OPEN_ON_MAP_PARAM = "open";

/** Shows a piece of equipment on the map, or starts putting it there. */
export const formatMapPath = (id: string) =>
  `${MAP_PATH}?${OPEN_ON_MAP_PARAM}=${encodeURIComponent(id)}` as const;

/** Where an admin adds and replaces the map. */
export const MAP_SETTINGS_PATH = `${ESTATE_SETTINGS_PATH}#map`;
