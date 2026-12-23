import { Anchor, Input } from "@mantine/core";
import type { ReactNode } from "react";

/** What a note says about its control: it failed, it's about to do something big, how it works, or it worked. */
export type ControlNoteTone = "error" | "warning" | "info" | "positive";

/** What to do about a note, beside it: Try again, or a link to where it's fixed or explained. */
export type ControlNoteAction =
  | { label: string; onClick: () => void; href?: never }
  | { label: string; href: string; onClick?: never };

/**
 * A note about one control, under it: a save that failed under its button (`error`, the
 * default), what a send is about to do (`warning`), how a setting works (`info`),
 * or what just happened (`positive`: "Saved", "Email sent"). Each is a mark and words in its tone, drawn by the theme's `InputError` styles, so an error matches a
 * field's own. It's about one control; a line about a page is a `Notice`, and plain help under a
 * field is the field's `description`. Errors are announced as they appear, warnings and good news politely; info is
 * there from the start, so it isn't. Nothing renders without `children`, so place it
 * unconditionally: `<ControlNote>{save.error}</ControlNote>`. `action` follows the words, or
 * takes a line of its own under a note of several lines. It's a block `span`, so it can also sit
 * in a field's `description`, which Mantine draws as a `p`. `size` follows the control above it.
 */
export function ControlNote({
  tone = "error",
  size,
  action,
  "data-testid": testId,
  children,
}: {
  tone?: ControlNoteTone | undefined;
  size?: "xs" | "sm" | undefined;
  action?: ControlNoteAction | undefined;
  "data-testid"?: string | undefined;
  children?: ReactNode;
}) {
  if (children === null || children === undefined || children === false || children === "") {
    return null;
  }
  const multiline = typeof children === "string" && children.includes("\n");
  return (
    <Input.Error
      size={size ?? "sm"}
      data-tone={tone === "error" ? undefined : tone}
      role={tone === "error" ? "alert" : tone === "info" ? undefined : "status"}
      data-testid={testId}
      renderRoot={(props) => <span {...props} />}
      style={{ whiteSpace: "pre-wrap" }}
    >
      {children}
      {action && (
        <>
          {multiline ? "\n" : " "}
          {action.href ? (
            <Anchor href={action.href} inherit c="inherit" fw={500} underline="always">
              {action.label}
            </Anchor>
          ) : (
            <Anchor
              component="button"
              type="button"
              onClick={action.onClick}
              inherit
              c="inherit"
              fw={500}
              underline="always"
            >
              {action.label}
            </Anchor>
          )}
        </>
      )}
    </Input.Error>
  );
}
