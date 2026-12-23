import { ActionIcon } from "@mantine/core";
import { QuestionIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useId } from "react";
import type { ReactNode } from "react";

import { TipPopover } from "./TipPopover.tsx";

/**
 * A small icon beside a term or an action that needs explaining ("Careful", an audited edit),
 * showing a sentence or two the way every info icon does (`TipPopover`): on hover, keyboard
 * focus, and tap, and pinned by a click until Esc or a click outside. It's Mantine's
 * `ActionIcon`, dimmed until hovered, so the keyboard reaches it, and the explanation is also its
 * accessible description, so a screen reader hears it without opening it. A question mark unless
 * `icon` says otherwise.
 */
export function HelpTip({
  label,
  size = 14,
  icon: TipIcon = QuestionIcon,
  children,
}: {
  /** What it's called when read out: "What Careful means". */
  label: string;
  size?: number | undefined;
  icon?: Icon | undefined;
  /** The explanation, a sentence or two. */
  children: ReactNode;
}) {
  const id = useId();
  const glyph = <TipIcon size={size} weight="bold" aria-hidden />;
  return (
    <>
      <TipPopover content={children}>
        <ActionIcon
          variant="transparent"
          size={size + 4}
          vars={() => ({
            root: {
              "--ai-color": "var(--mantine-color-dimmed)",
              "--ai-hover-color": "var(--mantine-color-text)",
            },
          })}
          style={{ cursor: "help", verticalAlign: "middle" }}
          aria-label={label}
          aria-describedby={id}
        >
          {glyph}
        </ActionIcon>
      </TipPopover>
      {/* Hidden but still read as the description; a link in it isn't a second tab stop. */}
      <span id={id} hidden>
        {children}
      </span>
    </>
  );
}
