import { ActionIcon, Menu } from "@mantine/core";
import {
  CopySimpleIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  LinkSimpleIcon,
  PaperPlaneTiltIcon,
  PencilSimpleIcon,
  ProhibitIcon,
  SignatureIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { getMainAction } from "./estate-files";
import type { EstateFile, MainAction } from "./estate-files";
import { canDeleteFile } from "./trash";

export type FileAction =
  | MainAction
  | "edit"
  | "end"
  | "links"
  | "download"
  | "duplicate"
  | "cancel"
  | "delete";

/** What the admin can do with a file, the next thing first. */
export const getFileActions = (file: EstateFile): ReadonlyArray<FileAction> => {
  const main = getMainAction(file);
  const isOut = file.signing?.status === "sent";

  return [
    ...(main ? [main] : []),
    ...(isOut && main !== "resend" ? (["resend"] as const) : []),
    ...(isOut ? (["links"] as const) : []),
    "download",
    "duplicate",
    ...(isOut ? (["cancel"] as const) : []),
    ...(canDeleteFile(file) ? (["delete"] as const) : []),
  ];
};

export const FILE_ACTIONS: Record<FileAction, { label: string; icon: Icon; isDanger?: boolean }> = {
  request: { label: "Request signatures", icon: SignatureIcon },
  continue: { label: "Continue draft", icon: PencilSimpleIcon },
  sign: { label: "Sign", icon: SignatureIcon },
  resend: { label: "Send a reminder", icon: PaperPlaneTiltIcon },
  edit: { label: "Edit details", icon: PencilSimpleIcon },
  end: { label: "Mark ended", icon: ProhibitIcon },
  links: { label: "Copy signing links", icon: LinkSimpleIcon },
  download: { label: "Download", icon: DownloadSimpleIcon },
  duplicate: { label: "Duplicate", icon: CopySimpleIcon },
  cancel: { label: "Cancel request", icon: ProhibitIcon, isDanger: true },
  delete: { label: "Delete", icon: TrashIcon, isDanger: true },
};

type FileMenuProps = {
  file: EstateFile;
  /** Left out where the page already has them as buttons. */
  except?: ReadonlyArray<FileAction>;
  size?: "sm" | "md";
  onAction: (action: FileAction) => void;
};

export const FileMenu = ({ file, except = [], size = "md", onAction }: FileMenuProps) => (
  <Menu position="bottom-end" width={200}>
    <Menu.Target>
      <ActionIcon variant="subtle" color="gray" size={size} aria-label={`More for ${file.name}`}>
        <DotsThreeVerticalIcon size={18} weight="bold" />
      </ActionIcon>
    </Menu.Target>
    <Menu.Dropdown>
      {getFileActions(file)
        .filter((action) => !except.includes(action))
        .map((action) => {
          const { label, icon: ActionGlyph, isDanger } = FILE_ACTIONS[action];

          return (
            <Menu.Item
              key={action}
              leftSection={<ActionGlyph size={14} />}
              color={isDanger ? "red" : undefined}
              onClick={() => onAction(action)}
            >
              {label}
            </Menu.Item>
          );
        })}
    </Menu.Dropdown>
  </Menu>
);
