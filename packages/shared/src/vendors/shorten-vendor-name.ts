/**
 * A company's name without how it's registered, which is what makes most of them long: "(Singapore)", "Pte. Ltd.". One
 * that is nothing else stays as it is.
 */
export const shortenVendorName = (name: string) =>
  name
    .replaceAll(/\s+\((?:singapore|s)\)/gi, "")
    .replace(/[\s,]+(?:(?:pte|pvt)\.?\s+)?(?:ltd|limited|llp|inc)\.?$/i, "")
    .trim() || name;
