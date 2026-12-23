import { cloneElement, isValidElement } from "react";
import type { MouseEvent, ReactNode } from "react";

type DialogTriggerProps = {
  onOpen: () => void;
  /** The button that opens the dialog. */
  children: ReactNode;
};

/** Opens a dialog from whatever button its caller passes it. The click stops there, so the button can sit in a row that links. */
export const DialogTrigger = ({ onOpen, children }: DialogTriggerProps) => {
  if (!isValidElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void }>(children)) {
    return null;
  }

  return cloneElement(children, {
    onClick: (event) => {
      event.stopPropagation();
      children.props.onClick?.(event);
      onOpen();
    },
  });
};
