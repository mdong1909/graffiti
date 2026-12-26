export const VENDORS_PATH = "/vendors";

/** The query parameter naming the vendor that's open. */
export const OPEN_VENDOR_PARAM = "vendor";

/** The ids of the categories the page shows the vendors of, with commas between. */
export const CATEGORY_PARAM = "category";

export const formatVendorPath = (id: string) => `${VENDORS_PATH}?${OPEN_VENDOR_PARAM}=${id}`;
