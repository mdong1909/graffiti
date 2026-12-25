import { TreeStructureIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { PageFact } from "../PageFact.tsx";

/** What a manager someone shares with the reader is called, before their name: "Both under". */
export function bothUnder(): string {
  return fbs(
    "Both under",
    "Before the name of the manager that a person and the reader both report up to, on their profile and hover card",
  );
}

/** The same in full, for its tip. */
export function bothReportUpTo(manager: string): string {
  return fbs(
    ["You both report up to ", fbs.param("manager", manager), "."],
    "Tip on the manager that a person and the reader both report up to",
  );
}

/**
 * The manager someone and the reader both report up to, on that person's card: `children` is their
 * `PersonName` with `before={bothUnder()}`, and `name` the name in it. A profile lists them among
 * its facts instead, labeled `bothUnder()`.
 */
export function SharedManagerFact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <PageFact icon={TreeStructureIcon} title={bothReportUpTo(name)}>
      {children}
    </PageFact>
  );
}
