import { Accordion as MantineAccordion } from "@mantine/core";
import * as React from "react";

type AccordionProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "defaultValue" | "onChange" | "dir"
> & {
  type: "single";
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  // Radix's single accordion could refuse to close its open item; Mantine's always can, so this is accepted and ignored.
  collapsible?: boolean;
};

const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(
  (
    { type: _type, collapsible: _collapsible, value, defaultValue, onValueChange, ...props },
    ref,
  ) => (
    <MantineAccordion
      ref={ref}
      value={value}
      defaultValue={defaultValue}
      onChange={(next) => onValueChange?.(next ?? "")}
      {...props}
    />
  ),
);

Accordion.displayName = "Accordion";

type AccordionItemProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string;
};

const AccordionItem = React.forwardRef<HTMLDivElement, AccordionItemProps>((props, ref) => (
  <MantineAccordion.Item ref={ref} {...props} />
));

AccordionItem.displayName = "AccordionItem";

const AccordionTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>((props, ref) => <MantineAccordion.Control ref={ref} {...props} />);

AccordionTrigger.displayName = "AccordionTrigger";

const AccordionContent = React.forwardRef<HTMLDivElement, ContentProps>((props, ref) => (
  <MantineAccordion.Panel ref={ref} {...props} />
));

AccordionContent.displayName = "AccordionContent";

// Mantine's collapse calls its transition handlers with no event.
type ContentProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onTransitionEnd" | "onTransitionStart"
>;

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
