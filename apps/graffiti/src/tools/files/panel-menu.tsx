import { ActionIcon, Menu } from "@mantine/core";
import { DotsThreeIcon, DownloadSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { formatDownloadPath } from "./paths";

/** What else can be done with the file that's open, beside the tabs of its panel. */
export const PanelMenu = ({ children }: { children: ReactNode }) => (
  <Menu position="bottom-end" width={208}>
    <Menu.Target>
      <ActionIcon variant="default" size="input-sm" aria-label="More actions">
        <DotsThreeIcon size={18} weight="bold" />
      </ActionIcon>
    </Menu.Target>
    <Menu.Dropdown>{children}</Menu.Dropdown>
  </Menu>
);

export const DownloadFileItem = ({ pdfId }: { pdfId: string }) => (
  <Menu.Item
    component="a"
    href={formatDownloadPath(pdfId)}
    download
    leftSection={<DownloadSimpleIcon size={14} />}
  >
    Download
  </Menu.Item>
);
