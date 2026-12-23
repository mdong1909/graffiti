import type { ArrangementState } from "@graffiti/client/arrange/useArrangement.ts";
import type { Arrangement } from "@graffiti/shared/arrange/arrangement.ts";
import type { Action } from "@graffiti/ui/actions";
import { PushPinIcon, PushPinSlashIcon } from "@phosphor-icons/react";

/**
 * Pin or Unpin for anything a sidebar can pin, for its right-click menu wherever it's shown: a
 * Recent entry, a thread's row, a person's page. Pinning puts it at the end of `slot`.
 */
export function pinActions<Entry, Slot extends string, Setting, Stored>(
  arrangement: Arrangement<Entry, Slot, Setting, Stored>,
  state: ArrangementState<Entry, Slot, Setting>,
  slot: Slot,
  entry: Entry,
): ReadonlyArray<Action> {
  // Until the account's pins are known, an edit does nothing.
  if (!state.known) {
    return [];
  }
  const entryKey = arrangement.spec.key(entry);
  if (arrangement.placeOf(state.shown, entryKey)) {
    return [
      {
        label: "Unpin from sidebar",
        icon: PushPinSlashIcon,
        group: "other",
        onSelect: () => state.arrange((slots) => arrangement.remove(slots, entryKey)),
      },
    ];
  }
  return [
    {
      label: "Pin to sidebar",
      icon: PushPinIcon,
      group: "other",
      onSelect: () =>
        state.arrange((slots) =>
          arrangement.insert(slots, entry, { slot, folder: null, index: slots[slot].length }),
        ),
    },
  ];
}

/** A group's fold, saved with the arrangement as a group setting. */
export interface SidebarFoldSetting {
  folded?: boolean | undefined;
}

/** A sidebar group's fold, for `SidebarGroupLabel`. */
export interface SidebarFold {
  open: boolean;
  onToggle: () => void;
}

/**
 * Whether a sidebar group (`SidebarGroupLabel`) is open, saved per group with the arrangement so
 * it's the same in every browser: `<SidebarGroupLabel {...useSidebarFold(state, "people")}>`.
 */
export function useSidebarFold<Entry, Slot extends string, Setting extends SidebarFoldSetting>(
  state: ArrangementState<Entry, Slot, Setting>,
  group: string,
): SidebarFold {
  const setting = state.saved.settings[group];
  const open = !setting?.folded;
  return {
    open,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `Setting` holds `folded`, and every other field is kept
    onToggle: () => state.setSetting(group, { ...setting, folded: open }),
  };
}
