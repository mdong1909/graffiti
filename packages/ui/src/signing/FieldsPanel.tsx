import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { Button, Text } from "@mantine/core";
import { DotsSixVerticalIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { signerColorStyle } from "./SignerDot.tsx";

import classes from "./FieldsPanel.module.css";

/** On every button of `FieldButtons`, for telling a drop back onto one from a drop elsewhere. */
export const FIELD_BUTTON_SELECTOR = "[data-field-button]";

type FieldsPanelProps = {
  /** Who the fields are for (`SignerMenu`). */
  signer: ReactNode;
  /** `FieldButtons`, one per group. */
  children: ReactNode;
  /** What finishes the document (`RequestSignaturesButton`). */
  footer: ReactNode;
};

/**
 * What goes on a document to be signed, beside its pages. On a phone it's under them, with the fields in
 * one row that scrolls sideways.
 */
export const FieldsPanel = ({ signer, children, footer }: FieldsPanelProps) => (
  <aside className={classes.panel} aria-label="Fields">
    {signer}
    <div className={classes.fields}>{children}</div>
    <div className={classes.footer}>{footer}</div>
  </aside>
);

export type FieldKind<Type extends string> = {
  type: Type;
  name: string;
  icon: Icon;
  /** Filled in without the signer doing anything. */
  isAutomatic?: boolean;
};

/** Beside the name of a kind of field that fills itself in. */
export const AutomaticTag = () => (
  <Text span size="xs" c="dimmed" className={classes.automatic}>
    Auto
  </Text>
);

type FieldButtonsProps<Type extends string> = {
  title: string;
  kinds: ReadonlyArray<FieldKind<Type>>;
  /** Whose fields these will be. */
  color: TRecipientColor;
  /** The kind that follows the pointer until it's put down. */
  picked: Type | null;
  isDisabled?: boolean;
  /** Pressed, to be dragged onto the page or placed with the next click. */
  onPick: (type: Type) => void;
  /** Chosen from the keyboard, which has no pointer to place it with. */
  onPlace: (type: Type) => void;
};

export const FieldButtons = <Type extends string>({
  title,
  kinds,
  color,
  picked,
  isDisabled = false,
  onPick,
  onPlace,
}: FieldButtonsProps<Type>) => (
  <div className={classes.group} role="group" aria-label={title} style={signerColorStyle(color)}>
    <Text size="xs" c="dimmed" className={classes.heading}>
      {title}
    </Text>
    {kinds.map(({ type, name, icon: FieldIcon, isAutomatic = false }) => (
      <button
        key={type}
        type="button"
        className={classes.button}
        data-field-button
        data-picked={picked === type || undefined}
        disabled={isDisabled}
        onPointerDown={(event) => {
          if (event.button === 0) {
            onPick(type);
          }
        }}
        onClick={(event) => {
          const isFromKeyboard = event.detail === 0;

          if (isFromKeyboard) {
            onPlace(type);
          }
        }}
      >
        <DotsSixVerticalIcon size={16} className={classes.grip} />
        <FieldIcon size={16} />
        <span>{name}</span>
        {isAutomatic && <AutomaticTag />}
      </button>
    ))}
  </div>
);

type RequestSignaturesButtonProps = {
  /** What's still to do before it can be sent, shown under the button. */
  missing: string | null;
  isDisabled?: boolean;
  onClick: () => void;
};

export const RequestSignaturesButton = ({
  missing,
  isDisabled = false,
  onClick,
}: RequestSignaturesButtonProps) => (
  <div className={classes.request}>
    <Button
      fullWidth
      leftSection={<PaperPlaneTiltIcon size={16} />}
      disabled={missing !== null || isDisabled}
      onClick={onClick}
    >
      Request signatures
    </Button>
    {missing && (
      <Text size="xs" c="dimmed" ta="center" role="status">
        {missing}
      </Text>
    )}
  </div>
);
