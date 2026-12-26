import { TIP_TOOLTIP } from "@graffiti/shared/tip.ts";
import { Tooltip, VisuallyHidden } from "@mantine/core";
import type { ButtonProps } from "@mantine/core";
import { useId } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { LoadingButton } from "./LoadingButton.tsx";

type NativeButtonProps = Omit<ComponentPropsWithoutRef<"button">, keyof ButtonProps | "children">;

/**
 * A button for an audited action: its mark (Graffiti's admin shield) and its label, with what
 * happens as its tooltip on hover and focus and as its accessible description.
 * The app writes the words, saying whose action it is and who's told: "Admin: Rosa gets
 * notified, and it’s recorded in the audit log."
 *
 * The tooltip doesn't open on touch, since a tap is the action. So say it again where the action
 * lands (an `AuditTip` in the dialog it opens), or keep the action one that's easy to undo.
 */
export function AuditButton({
  mark,
  note,
  size = "xs",
  variant = "default",
  loadingLabel,
  children,
  ...props
}: {
  /** Whose action it is, at the button's icon size: 14px for `xs`, 16px for `sm`. */
  mark: ReactNode;
  /** What happens, a sentence: its tooltip and its accessible description. */
  note: string;
  /** What it says while `loading`. */
  loadingLabel?: string | undefined;
  children: ReactNode;
} & Omit<ButtonProps, "leftSection" | "rightSection" | "children"> &
  NativeButtonProps) {
  const id = useId();
  return (
    <>
      <Tooltip label={note} {...TIP_TOOLTIP} events={{ hover: true, focus: true, touch: false }}>
        <LoadingButton
          size={size}
          variant={variant}
          loadingLabel={loadingLabel}
          leftSection={mark}
          aria-describedby={id}
          {...props}
        >
          {children}
        </LoadingButton>
      </Tooltip>
      <VisuallyHidden id={id}>{note}</VisuallyHidden>
    </>
  );
}
