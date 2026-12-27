export const EQUIPMENT_PATH = "/equipment";

/** The query parameter naming the tile or item that's open. */
export const OPEN_EQUIPMENT_PARAM = "open";

/** The ids of the categories the page shows the equipment of, with commas between. */
export const CATEGORY_PARAM = "category";

export const formatEquipmentPath = (id: string) =>
  `${EQUIPMENT_PATH}?${OPEN_EQUIPMENT_PARAM}=${id}`;
