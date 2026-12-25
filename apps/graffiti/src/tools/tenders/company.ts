export type AcraStatus = "registered" | "deregistered" | "not-found";

/** What ACRA's register says about a UEN. */
export type AcraEntry = {
  acraStatus: AcraStatus;
  /** Null when it isn't in the register. */
  acraName: string | null;
};

export type BidCompany = {
  uen: string | null;
  acraName: string | null;
  /** Null when the register couldn't be asked. */
  acraStatus: AcraStatus | null;
};

/** The company a bid came from, by its registered name: "UP EXAMPLE PTE. LTD. (UEN 201912345K)". Null with no UEN. */
export const formatBidCompany = ({ uen, acraName, acraStatus }: BidCompany) => {
  if (uen === null) {
    return null;
  }

  if (acraStatus === null) {
    return `UEN ${uen}, not checked with ACRA`;
  }

  if (acraStatus === "not-found") {
    return `UEN ${uen}, not found at ACRA`;
  }

  return `${acraName} (UEN ${uen})${acraStatus === "deregistered" ? ", deregistered at ACRA" : ""}`;
};
