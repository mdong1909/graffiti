import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { ActionIcon, Menu } from "@mantine/core";
import {
  CopyIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  PencilSimpleIcon,
  ProhibitIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { toHref } from "../../client/url/href";
import { formatDownloadPath, formatFileEditPath } from "./paths";
import type { FileRow } from "./views";

type FileTileMenuProps = {
  file: FileRow;
  onDuplicate: () => void;
  onCancel: () => void;
  onDelete: () => void;
};

/** What can be done with a file without opening it. The panel has the rest. */
export const FileTileMenu = ({ file, onDuplicate, onCancel, onDelete }: FileTileMenuProps) => {
  const team = useCurrentTeam();
  const canSend = hasPermission(team.access, "esignature.send");

  return (
    <Menu position="bottom-end" width={200}>
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`More for ${file.name}`}>
          <DotsThreeVerticalIcon size={18} weight="bold" />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {canSend && file.envelopeStatus === "DRAFT" && (
          <Menu.Item
            component={Link}
            href={toHref(formatFileEditPath(file.id))}
            prefetch
            leftSection={<PencilSimpleIcon size={14} />}
          >
            Continue draft
          </Menu.Item>
        )}
        <Menu.Item
          component="a"
          href={formatDownloadPath(file.pdfId)}
          download
          leftSection={<DownloadSimpleIcon size={14} />}
        >
          {file.envelopeStatus === "COMPLETED" ? "Download signed PDF" : "Download"}
        </Menu.Item>
        {canSend && file.envelopeId && (
          <Menu.Item leftSection={<CopyIcon size={14} />} onClick={onDuplicate}>
            Duplicate
          </Menu.Item>
        )}
        {canSend && file.envelopeStatus === "PENDING" && (
          <Menu.Item leftSection={<ProhibitIcon size={14} />} color="red" onClick={onCancel}>
            Cancel request
          </Menu.Item>
        )}
        {file.canDelete && (
          <Menu.Item leftSection={<TrashIcon size={14} />} color="red" onClick={onDelete}>
            Delete
          </Menu.Item>
        )}
      </Menu.Dropdown>
    </Menu>
  );
};
