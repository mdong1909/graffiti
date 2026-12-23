import type { FiledContract } from "./views";

/** What nobody has filled in yet, in words. */
export const getMissing = ({
  vendor,
  area,
  startsOn,
  endsOn,
  areDatesConfirmed,
}: Pick<FiledContract, "vendor" | "area" | "startsOn" | "endsOn" | "areDatesConfirmed">) =>
  [
    vendor === null && "vendor",
    area === null && "area of work",
    startsOn === null && endsOn === null && !areDatesConfirmed && "dates",
  ].filter((part) => part !== false);
