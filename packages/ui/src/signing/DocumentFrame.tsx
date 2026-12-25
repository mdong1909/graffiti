import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AppLink } from "../AppLink.tsx";

import classes from "./DocumentFrame.module.css";

type DocumentFrameProps = {
  backHref: string;
  backLabel: string;
  title: ReactNode;
  /** After the title: its status, and whether it's saved. */
  status?: ReactNode;
  /** Icon buttons at the header's end. */
  actions?: ReactNode;
  /** The document's pages, and a panel beside them or, on a phone, under them. */
  children: ReactNode;
};

/** A window given over to one document, with a header to leave it by. */
export const DocumentFrame = ({
  backHref,
  backLabel,
  title,
  status,
  actions,
  children,
}: DocumentFrameProps) => (
  <div className={classes.frame}>
    <header className={classes.header}>
      <Tooltip label={backLabel}>
        <ActionIcon
          component={AppLink}
          href={backHref}
          variant="subtle"
          color="gray"
          aria-label={backLabel}
        >
          <ArrowLeftIcon size={18} />
        </ActionIcon>
      </Tooltip>
      <div className={classes.title}>{title}</div>
      <div className={classes.status}>{status}</div>
      {actions}
    </header>
    <div className={classes.body}>{children}</div>
  </div>
);
