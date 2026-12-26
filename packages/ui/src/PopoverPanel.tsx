import { usePhone } from "@graffiti/client/phone.ts";
import { Divider, UnstyledButton } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import type { ReactElement, ReactNode } from "react";

import { PhoneSheet } from "./PhoneSheet.tsx";
import { Popover } from "./Popover.tsx";
import type { PopoverProps } from "./Popover.tsx";

import classes from "./theme/PopoverPanel.module.css";

/** A panel's way on: one full-width item after a separator ("View all in Inbox"). */
export interface PopoverPanelFooter {
  label: ReactNode;
  icon?: Icon | undefined;
  /** A page in the app; or leave it out and pass `onClick`. */
  href?: LinkProps["href"] | undefined;
  onClick?: (() => void) | undefined;
  /** Dimmed at the item's end, like how many are picked. */
  end?: ReactNode | undefined;
}

/**
 * A dropdown of content rather than actions (the bell, the status pill, a filter): Mantine's
 * `Popover` drawn with the same parts as a `Menu`. An optional `title` row with an `action` at
 * its end, the content, and a `footer` item after a separator, all on one 12px inset, 340px wide.
 * Put its rows in a `RowList variant="menu"`. For a list of actions, use `Menu`. Every
 * `Popover` prop passes through: `label`, `position`, `trapFocus`. It's controlled (`opened`,
 * `onChange`), and closes on Esc as every `Popover` does.
 *
 * On a phone it opens as a sheet from the bottom instead, as tall as its content up to most of
 * the screen, with the header dialogs have (its `title`, or `label`, and close) and the same
 * content and footer. Its `target` toggles it there by itself, as every caller's does.
 */
export function PopoverPanel({
  target,
  title,
  action,
  footer,
  children,
  width = 340,
  opened,
  onChange,
  ...props
}: Omit<PopoverProps, "children" | "opened" | "onChange"> & {
  /** Controlled: the target toggles it. */
  opened: boolean;
  onChange: (opened: boolean) => void;
  /** What opens it: a button that takes a ref. */
  target: ReactElement;
  title?: ReactNode | undefined;
  /** Beside the title, at the row's end. */
  action?: ReactNode | undefined;
  footer?: PopoverPanelFooter | undefined;
  children: ReactNode;
}) {
  const phone = usePhone() === true;
  const footerItem = footer && (
    <>
      <Divider my={4} />
      <PanelFooter footer={footer} />
    </>
  );
  if (phone) {
    return (
      <>
        {target}
        <PhoneSheet
          opened={opened}
          onClose={() => onChange(false)}
          title={title ?? props.label}
          actions={action}
        >
          {children}
          {footerItem}
        </PhoneSheet>
      </>
    );
  }
  return (
    <Popover
      shadow="md"
      width={width}
      opened={opened}
      onChange={onChange}
      // No taller than the window has room for: the rest of a long one scrolls inside it.
      middlewares={{ size: { padding: 8 } }}
      {...props}
    >
      <Popover.Target>{target}</Popover.Target>
      <Popover.Dropdown className={classes.dropdown}>
        {(title || action) && (
          <div className={classes.title}>
            <span className={classes.titleText}>{title}</span>
            {action}
          </div>
        )}
        {children}
        {footerItem}
      </Popover.Dropdown>
    </Popover>
  );
}

function PanelFooter({
  footer: { label, icon: FooterIcon, href, onClick, end },
}: {
  footer: PopoverPanelFooter;
}) {
  const content = (
    <>
      {FooterIcon && (
        <span className={classes.footerIcon}>
          <FooterIcon size={16} />
        </span>
      )}
      <span>{label}</span>
      {end && <span className={classes.footerEnd}>{end}</span>}
    </>
  );
  return href ? (
    <UnstyledButton component={Link} href={href} onClick={onClick} className={classes.footer}>
      {content}
    </UnstyledButton>
  ) : (
    <UnstyledButton onClick={onClick} className={classes.footer}>
      {content}
    </UnstyledButton>
  );
}
