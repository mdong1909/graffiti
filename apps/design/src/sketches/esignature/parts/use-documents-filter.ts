import { useState } from "react";

import type { SketchDocument } from "./documents";
import { DOCUMENTS, TODAY } from "./documents";
import { STATUS_FILTERS } from "./statuses";

export const PERIODS = ["7d", "2w", "30d", "any"] as const;

type Period = (typeof PERIODS)[number];

/** What narrows the list, held here where the app holds it in the address. */
export const useDocumentsFilter = () => {
  const [period, setPeriod] = useState<Period>("any");
  const [status, setStatus] = useState<string | null>(null);
  const [senders, setSenders] = useState<ReadonlyArray<string>>([]);

  // Each status counts what the other filters leave, as the app's does.
  const beforeStatus = DOCUMENTS.filter(
    (document) =>
      isWithin(document, period) && (senders.length === 0 || senders.includes(document.sender)),
  );

  return {
    period,
    setPeriod,
    status,
    setStatus,
    senders,
    setSenders,
    statuses: STATUS_FILTERS.map((each) => ({
      ...each,
      count: beforeStatus.filter(each.has).length,
    })),
    found: beforeStatus.filter(
      STATUS_FILTERS.find(({ value }) => value === status)?.has ?? Boolean,
    ),
  };
};

export type DocumentsFilter = ReturnType<typeof useDocumentsFilter>;

export const SENDERS = [...new Set(DOCUMENTS.map(({ sender }) => sender))];

const DAYS: Record<Exclude<Period, "any">, number> = {
  "7d": 7,
  "2w": 14,
  "30d": 30,
};

const DAY_MS = 86_400_000;

const isWithin = ({ createdAt }: SketchDocument, period: Period) =>
  period === "any" || createdAt.getTime() >= TODAY.getTime() - DAYS[period] * DAY_MS;
