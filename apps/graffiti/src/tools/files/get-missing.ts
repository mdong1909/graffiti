import type { FileRow } from "./views";

/** What nobody has filled in for a contract yet, in words. A plain upload needs none of it. */
export const getMissing = ({
  status,
  vendor,
  area,
  startsOn,
  endsOn,
  areDatesConfirmed,
}: Pick<FileRow, "status" | "vendor" | "area" | "startsOn" | "endsOn" | "areDatesConfirmed">) => {
  if (status === null) {
    return [];
  }

  return [
    vendor === null && "vendor",
    area === null && "area of work",
    startsOn === null && endsOn === null && !areDatesConfirmed && "dates",
  ].filter((part) => part !== false);
};
