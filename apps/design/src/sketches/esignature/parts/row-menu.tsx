import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import {
  ClockCounterClockwiseIcon,
  CopyIcon,
  DownloadSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import type { SketchDocument } from "./documents";
import { MAIN_ACTIONS } from "./main-actions";

type RowMenuProps = {
  document: SketchDocument;
  variant?: "subtle" | "default";
};

export const RowMenu = ({ document, variant }: RowMenuProps) => (
  <ActionsButton
    label={`More for ${document.title}`}
    actions={() => getActions(document)}
    variant={variant}
  />
);

const getActions = ({ title, status, mainAction }: SketchDocument): ReadonlyArray<Action> => {
  const main = mainAction ? MAIN_ACTIONS[mainAction] : null;

  return [
    ...(main && !main.isDisabled && mainAction !== "download"
      ? [{ label: main.label, icon: main.icon, group: "primary", onSelect: doNothing } as const]
      : []),
    { label: "Download", icon: DownloadSimpleIcon, group: "other", onSelect: doNothing },
    { label: "Duplicate", icon: CopyIcon, group: "other", onSelect: doNothing },
    ...(status === "Pending"
      ? [
          {
            label: "Resend",
            icon: ClockCounterClockwiseIcon,
            group: "other",
            onSelect: doNothing,
          } as const,
        ]
      : []),
    ...(status === "Draft"
      ? [
          {
            label: "Delete",
            icon: TrashIcon,
            group: "destructive",
            confirm: {
              title: `Delete ${title}?`,
              body: "This is a sketch, so nothing is deleted.",
              action: "Delete",
              onConfirm: async () => undefined,
            },
          } as const,
        ]
      : []),
  ];
};

const doNothing = () => undefined;
