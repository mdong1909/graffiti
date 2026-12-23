import { CONTRACT_STATUSES } from "./contract-status";
import { formatDay } from "./format-day";
import type { FiledContract } from "./views";

/** Every word typed is somewhere in what the app shows about the contract. */
export const matchesWords = (contract: FiledContract, words: string) => {
  const days = [contract.signedOn, contract.startsOn, contract.endsOn].filter(
    (day) => day !== null,
  );

  const text = [
    contract.name,
    contract.description,
    contract.vendor,
    contract.area,
    CONTRACT_STATUSES[contract.status].label,
    contract.datesConfirmedBy,
    contract.endedBy,
    ...contract.files.map(({ title }) => title),
    ...days,
    ...days.map(formatDay),
  ]
    .join(" ")
    .toLowerCase();

  return words
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};
