import { Group, Pill, SegmentedControl, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { AccountAvatar } from "./AccountAvatar.tsx";
import { useCompany } from "./company.tsx";

/** Whose things a list shows, narrowest first. */
export type ListScope = "you" | "team" | "all";

/**
 * The words every list uses for `scope`: You, Your team, and All of the company (`useCompany`),
 * or Everyone in an app that names no company.
 */
export function listScopeLabel(scope: ListScope, company: string | null): string {
  if (scope !== "all") {
    return scope === "you" ? "You" : "Your team";
  }
  return company ? `All of ${company}` : "Everyone";
}

/** @deprecated Use `listScopeLabel`, which names the app's company. */
export const LIST_SCOPE_LABELS: Record<ListScope, string> = {
  you: "You",
  team: "Your team",
  all: "Everyone",
};

const ORDER: ReadonlyArray<ListScope> = ["you", "team", "all"];

/**
 * Whose things a list shows, first in a tool page's `ToolHomeToolbar`: Mantine's
 * `SegmentedControl` over the scopes the page offers, always in the same words and order (You,
 * Your team, All of the company). Someone else's list, reached from search or their profile, shows
 * `other` as a pill after it, removed with its ×, and no scope is selected while it's there.
 *
 * A list whose default scope has nothing opens on All of the company instead (`openingScope` in
 * `@graffiti/ui/listScope.ts`), selected here, with `note` under the switch saying why, so it
 * never changes scope silently. While the list doesn't know its scope yet (it opens on whichever
 * has something), `value` is `null` and no segment is selected, so it never shows one and then
 * flips to another.
 */
export function ScopeSwitch({
  choices,
  value,
  onChange,
  other,
  note,
}: {
  /** The scopes this list offers; drawn narrowest first whatever order they're given in. */
  choices: ReadonlyArray<ListScope>;
  /** The scope shown, or `null` while it isn't known yet. */
  value: ListScope | null;
  onChange: (scope: ListScope) => void;
  /** Someone else whose list this is instead: their name, photo, and what removing it does. */
  other?: { name: string; photo?: string | null; onClear: () => void } | null | undefined;
  /** Why the list shows a scope it wasn't asked for: "Your team has no alerts firing, so…". */
  note?: ReactNode | undefined;
}) {
  const company = useCompany();
  const shown = ORDER.filter((scope) => choices.includes(scope));
  // Its own width, so it doesn't stretch across a section that stacks its children.
  const control = (
    // Someone else’s name wraps under the switch rather than running off a phone.
    <Group gap="xs" wrap="wrap" w="fit-content">
      <SegmentedControl
        aria-label="Scope"
        size="sm"
        data={shown.map((scope) => ({
          value: scope,
          label: listScopeLabel(scope, company?.name ?? null),
        }))}
        // With someone else picked, or before the scope is known, no segment is selected.
        value={other || value === null ? "" : value}
        onChange={(next) => {
          const scope = shown.find((each) => each === next);
          if (scope) {
            onChange(scope);
          }
        }}
      />
      {other && (
        <Pill
          size="md"
          withRemoveButton
          onRemove={other.onClear}
          removeButtonProps={{ "aria-label": `Remove ${other.name}` }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <AccountAvatar size={16} src={other.photo} name={other.name} />
            {other.name}
          </span>
        </Pill>
      )}
    </Group>
  );
  return note ? (
    <Stack gap={6}>
      {control}
      <Text size="xs" c="dimmed">
        {note}
      </Text>
    </Stack>
  ) : (
    control
  );
}
