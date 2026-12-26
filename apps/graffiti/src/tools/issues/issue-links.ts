import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import type { IssueLink } from "@graffiti/ui/issues/IssueLinks";
import { CheckIcon } from "@phosphor-icons/react";

import { toHref } from "../../client/url/href";
import { isSignedByAll } from "../files/file-status";
import { formatFilePath } from "../files/paths";
import { formatTenderPath } from "../tenders/paths";
import type { IssueActivityRow } from "./views";

type LinksOfIssue = Pick<IssueActivityRow, "tenders" | "contracts">;

/** An issue's tenders and contracts as rows, each saying how it stands. */
export const getIssueLinks = (
  { tenders, contracts }: LinksOfIssue,
  isDone: boolean,
): Array<IssueLink> => [
  ...tenders.map((tender) => ({
    id: tender.id,
    kind: "tender" as const,
    name: tender.title,
    about: formatClosing(tender),
    state: formatBids(tender.bidCount),
    tone: tender.isClosed ? ("neutral" as const) : ("info" as const),
    href: toHref(formatTenderPath(tender.id)),
  })),
  ...contracts.map((contract) => ({
    id: contract.id,
    kind: "contract" as const,
    name: contract.name,
    about: describeContract(contract, isDone),
    ...getContractState(contract),
    href: toHref(formatFilePath(contract.id)),
  })),
];

const formatClosing = ({ isClosed, closesOn }: { isClosed: boolean; closesOn: string }) =>
  `${isClosed ? "Closed" : "Closes"} ${formatDay(closesOn)}`;

const formatBids = (count: number) => {
  if (count === 0) {
    return "No bids";
  }

  return count === 1 ? "1 bid" : `${count} bids`;
};

type ContractRow = IssueActivityRow["contracts"][number];

const describeContract = (contract: ContractRow, isDone: boolean) => {
  const { status, signedOn } = contract;

  if (isContractSigned(contract)) {
    return signedOn ? `Signed ${formatDay(signedOn)}` : "Everyone has signed";
  }

  if (status === DocumentStatus.PENDING) {
    return isDone ? "Out for signing" : "Closes this issue once everyone has signed";
  }

  return "Ask for signatures again in Files";
};

const getContractState = (contract: ContractRow) => {
  const { status, signedCount, signerCount, isYourTurn } = contract;

  if (isContractSigned(contract)) {
    return { state: "Signed", tone: "positive", stateIcon: CheckIcon } as const;
  }

  if (status === DocumentStatus.PENDING) {
    return isYourTurn
      ? ({ state: "To sign", tone: "warning" } as const)
      : ({ state: `${signedCount} of ${signerCount} signed`, tone: "info" } as const);
  }

  return status === DocumentStatus.REJECTED
    ? ({ state: "Refused", tone: "danger" } as const)
    : ({ state: "Cancelled", tone: "neutral" } as const);
};

const isContractSigned = ({ status, signedCount, signerCount }: ContractRow) =>
  isSignedByAll({
    envelopeStatus: status,
    signedCount,
    signerCount,
  });
