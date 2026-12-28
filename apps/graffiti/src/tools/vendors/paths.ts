export const VENDORS_PATH = "/vendors";

/** The query parameter naming the vendor that's open. */
export const OPEN_VENDOR_PARAM = "vendor";

export const formatVendorPath = (id: string) => `${VENDORS_PATH}?${OPEN_VENDOR_PARAM}=${id}`;
