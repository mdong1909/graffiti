import { useState } from "react";

import type { Issue, VisitItem } from "./estate-issues";
import { IssuePanel } from "./issue-panel";
import { NewIssuePanel } from "./new-issue-panel";
import type { Issues } from "./use-issues";

type IssueDeskProps = {
  desk: Issues;
  openNumber: number | null;
  onOpenChange: (number: number | null) => void;
  /** The issues the arrows go through. */
  shown: ReadonlyArray<Issue>;
  /** The form for a new one is open, for the equipment it can be about. */
  adding: ReadonlyArray<EquipmentName> | null;
  onAddingChange: (equipment: ReadonlyArray<EquipmentName> | null) => void;
};

export type EquipmentName = Pick<VisitItem, "id" | "name">;

/** What opens over a page that lists issues: one of them, or the form for a new one. */
export const IssueDesk = ({
  desk,
  openNumber,
  onOpenChange,
  shown,
  adding,
  onAddingChange,
}: IssueDeskProps) => {
  const open = desk.issues.find(({ number }) => number === openNumber);
  const index = shown.findIndex(({ number }) => number === openNumber);
  const previous = index === -1 ? undefined : shown[index - 1];
  const next = index === -1 ? undefined : shown[index + 1];

  if (adding) {
    return (
      <NewIssuePanel
        equipment={adding}
        onClose={() => onAddingChange(null)}
        onCreate={(draft) => {
          onOpenChange(desk.create(draft));
          onAddingChange(null);
        }}
      />
    );
  }

  return (
    open && (
      <IssuePanel
        issue={open}
        desk={desk}
        onPrevious={previous && (() => onOpenChange(previous.number))}
        onNext={next && (() => onOpenChange(next.number))}
        onFoundProblem={() => onAddingChange(open.visit?.items ?? [])}
        onClose={() => onOpenChange(null)}
      />
    )
  );
};

/** Which issue is open, or that a new one is being written. */
export const useIssueDesk = (startsAt: number | null = null, startsAdding = false) => {
  const [openNumber, onOpenChange] = useState(startsAt);
  const [adding, onAddingChange] = useState<ReadonlyArray<EquipmentName> | null>(
    startsAdding ? [] : null,
  );

  return { openNumber, onOpenChange, adding, onAddingChange };
};
