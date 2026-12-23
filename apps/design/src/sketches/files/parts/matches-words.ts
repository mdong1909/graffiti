import { CONTRACT_STATUSES, formatDay, getContractStatus, TODAY } from "./filed-contracts";
import type { FiledContract } from "./filed-contracts";

/** Every word typed is somewhere in what the app shows about the contract, or in its PDFs. */
export const matchesWords = (contract: FiledContract, pdfText: string, words: string) => {
  const { name, description, vendor, area, files, confirmedBy, endedBy, toCheck } = contract;
  const days = [contract.signedOn, contract.startsOn, contract.endsOn].filter((day) => day !== "");

  const text = [
    name,
    description,
    vendor ?? "Not known",
    area,
    CONTRACT_STATUSES[getContractStatus(contract, TODAY)].label,
    ...files,
    ...days,
    ...days.map(formatDay),
    contract.endsOn === "" ? "No end date" : "",
    confirmedBy === null ? "Not confirmed" : `Confirmed by ${confirmedBy}`,
    endedBy ?? "",
    toCheck?.reason ?? "",
    pdfText,
  ]
    .join(" ")
    .toLowerCase();

  return words
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};
