import { ResultRow } from "@graffiti/ui/ResultRow";
import type { ReactNode } from "react";

import { SearchOption } from "./SearchBox.tsx";

/**
 * Something the whole query names, and where it goes: `@graffiti/shared/markdown/references.ts`'
 * `resolveReferences` gives these, with the app adding each one's mark.
 */
export interface GoToTarget {
  /** What it names, unique among the targets: `jira:RM-12`. */
  key: string;
  /** How it reads, as it would be typed: `RM-12`, `~ana`. */
  label: string;
  /** What it is: "Jira issue". */
  subtitle: string;
  /** A path in the app, or a link that leaves it. */
  href: string;
  /** True when `href` leaves the app. */
  external: boolean;
  /** Its mark, as the app's results draw one: a service's mark, a person's avatar. */
  icon: ReactNode;
}

/**
 * A row for each thing the query names, to put first among a search's options so Enter goes
 * straight to it: titled as it's typed, saying what it is at its end, and where it goes under
 * its title. Picking one submits its `href`; open one that leaves the app in a new tab.
 */
export function GoToOptions({ targets }: { targets: ReadonlyArray<GoToTarget> }) {
  return targets.map((target) => (
    <SearchOption key={`go-to:${target.key}`} value={target.href}>
      <ResultRow
        icon={target.icon}
        title={target.label}
        subtitle={
          target.external ? `Opens on ${new URL(target.href).host}` : `Go to ${target.href}`
        }
        label={target.subtitle}
      />
    </SearchOption>
  ));
}
