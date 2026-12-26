import { OVERLAY_SIZES } from "@graffiti/shared/form.ts";
import type { OverlaySize } from "@graffiti/shared/form.ts";
import { Modal } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import type { FormEvent, ReactNode } from "react";

import { hasFloatingPanelOverDialogs } from "./FloatingPanel.tsx";
import { Notice } from "./Notice.tsx";
import { OverlayFooter } from "./OverlayFooter.tsx";
import { OverlayHeader } from "./OverlayHeader.tsx";

import classes from "./Overlay.module.css";

/**
 * Every modal: something to finish or cancel before going back to the page (a form, a full list,
 * details, a picker), over the page dimmed. The header has its `icon`, bare, the `title`, an
 * optional `description`, icon `actions`, and close; the body is `FormSection`s, or rows that run
 * edge to edge on the same inset; the footer has a `note` or `error` and the `footer` buttons,
 * Cancel first, staying in view while the body scrolls. With `onSubmit` the body and footer are one
 * `<form>`, so Enter submits and the main button can be `type="submit"`.
 *
 * It comes in the sizes floating panels do (`OVERLAY_SIZES`): `sm` by default. It fills the screen
 * on phones, except at `xs`, a confirmation, which stays a small dialog over the page; `full` is
 * the whole window everywhere, for content that fills it, like a zoomed diagram.
 */
export function Dialog({
  opened,
  onClose,
  tone,
  icon,
  title,
  description,
  actions,
  size = "sm",
  note,
  error,
  alert,
  footer,
  onSubmit,
  onExited,
  keepMounted = false,
  children,
}: {
  opened: boolean;
  onClose: () => void;
  /** Its header red all across, for something dangerous (`DangerConsentDialog` draws the rest). */
  tone?: "danger" | undefined;
  /** What it's about, drawn bare in the header. */
  icon: Icon;
  title: ReactNode;
  /** A line under the title on what it's for, when the title doesn't say. */
  description?: ReactNode | undefined;
  /** Icon buttons in the header, before close. */
  actions?: ReactNode | undefined;
  size?: OverlaySize | undefined;
  /** A line at the footer's start, like what happens on save. An `error` replaces it. */
  note?: ReactNode | undefined;
  error?: ReactNode | undefined;
  /**
   * Why its write failed, over the body, from `useDialogWrite`. A dialog that opens again because
   * of it starts there, so it's seen and read out before the form it's about.
   */
  alert?: ReactNode | undefined;
  /** The footer's buttons, Cancel first and the main one last. */
  footer?: ReactNode | undefined;
  onSubmit?: ((event: FormEvent<HTMLFormElement>) => void) | undefined;
  /** Once it has closed and its exit has played, to reset what it showed. */
  onExited?: (() => void) | undefined;
  /** Keeps what was filled in while it's closed, for one that may open again (`useDialogWrite`). */
  keepMounted?: boolean | undefined;
  /**
   * `FormSection`s or rows, or a component holding the form's state that renders a `<form>` with
   * them and an `OverlayFooter` last (then leave out `footer`, `note`, and `error`).
   */
  children: ReactNode;
}) {
  const full = size === "full";
  const fills = size !== "xs" && !full;
  const content = (
    <>
      <Modal.Body
        className={classes.body}
        data-fills={fills || undefined}
        data-full={full || undefined}
      >
        {alert === null || alert === undefined ? null : (
          <div className={classes.alert} data-autofocus tabIndex={-1}>
            <Notice tone="danger">{alert}</Notice>
          </div>
        )}
        {children}
      </Modal.Body>
      <OverlayFooter note={note} error={error}>
        {footer}
      </OverlayFooter>
    </>
  );
  return (
    <Modal.Root
      {...(fills && { variant: "form" })}
      opened={opened}
      onClose={() => {
        // Mantine handles Escape in capture, before the floating panel receives it.
        if (!hasFloatingPanelOverDialogs()) {
          onClose();
        }
      }}
      keepMounted={keepMounted}
      // Modal.Root reads its defaults from `ModalRoot`, not the theme's `Modal`.
      centered
      radius="lg"
      size={full ? "100%" : OVERLAY_SIZES[size]}
      fullScreen={full}
      {...(onExited && { onExitTransitionEnd: onExited })}
    >
      <Modal.Overlay />
      <Modal.Content className={classes.content} data-full={full || undefined}>
        <OverlayHeader
          tone={tone}
          icon={icon}
          title={title}
          titleComponent={Modal.Title}
          description={description}
          actions={actions}
          close={
            <Modal.CloseButton
              size="sm"
              aria-label={fbs("Close", "Names the × that closes a dialog")}
            />
          }
        />
        {onSubmit ? (
          <form
            // Never the default GET, which would put what was typed, such as a password, in the URL.
            method="post"
            className={classes.form}
            data-fills={fills || undefined}
            onSubmit={onSubmit}
            noValidate
          >
            {content}
          </form>
        ) : (
          content
        )}
      </Modal.Content>
    </Modal.Root>
  );
}
