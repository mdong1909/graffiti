import { useEffect, useRef } from "react";

import { useShortcut } from "../shortcuts/react.tsx";
import { CLOSE_ISSUE, NEXT_ISSUE, PREVIOUS_ISSUE } from "./shortcuts.ts";

type IssueListShortcutsOptions = {
  /** Every issue listed, in its order. */
  numbers: ReadonlyArray<number>;
  open: number | null;
  onOpen: (number: number | null) => void;
};

/** J and K open the next and previous issue, and Esc closes it. The list, given the `ref`, scrolls to keep up. */
export const useIssueListShortcuts = ({ numbers, open, onOpen }: IssueListShortcutsOptions) => {
  const list = useRef<HTMLUListElement>(null);
  const isStepping = useRef(false);

  const step = (by: 1 | -1) => {
    const at = open === null ? -1 : numbers.indexOf(open);
    // One that isn't listed, such as after it's done, has no neighbours, so either key starts at the top.
    const next = numbers[at === -1 ? 0 : at + by];

    if (next === undefined) {
      return false;
    }

    isStepping.current = true;
    onOpen(next);

    return true;
  };

  useShortcut(NEXT_ISSUE, () => step(1), { repeat: true });
  useShortcut(PREVIOUS_ISSUE, () => step(-1), { repeat: true });
  useShortcut(CLOSE_ISSUE, () => onOpen(null), { when: open !== null });

  useEffect(() => {
    if (isStepping.current) {
      isStepping.current = false;
      list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);

  return list;
};
