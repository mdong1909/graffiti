import type { MantineStyleProp } from "@mantine/core";
import { createScopedKeydownHandler, Radio, SegmentedControl, UnstyledButton } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./radio-group.module.css";

type RadioGroupProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "defaultValue" | "onChange" | "dir"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
};

type RadioGroupContextValue = {
  value: string | undefined;
  setValue: (value: string) => void;
  disabled?: boolean;
};

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(null);

// Items sit anywhere inside the group (callers wrap each in its own row with a label), so, as in Radix, the group is
// a `radiogroup` holding the shared value and each item is a `radio` button drawing Mantine's radio mark. A button
// rather than an input keeps a caller's `after:` overlay clickable and a `<label htmlFor>` pointing at it.
const RadioGroup = React.forwardRef<HTMLDivElement, RadioGroupProps>(
  ({ value, defaultValue, onValueChange, disabled, className, ...props }, ref) => {
    const [selected, setSelected] = useUncontrolled<string | undefined>({
      value,
      defaultValue,
      onChange: (next) => {
        if (next !== undefined) {
          onValueChange?.(next);
        }
      },
    });

    const context = React.useMemo(
      () => ({ value: selected, setValue: setSelected, disabled }),
      [selected, setSelected, disabled],
    );

    return (
      <RadioGroupContext.Provider value={context}>
        <div ref={ref} role="radiogroup" className={cn(classes.group, className)} {...props} />
      </RadioGroupContext.Provider>
    );
  },
);

RadioGroup.displayName = "RadioGroup";

type RadioGroupItemProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value"> & {
  value: string;
};

const RadioGroupItem = React.forwardRef<HTMLButtonElement, RadioGroupItemProps>(
  ({ value, className, disabled, onClick, onKeyDown, ...props }, ref) => {
    const context = React.useContext(RadioGroupContext);

    if (!context) {
      throw new Error("RadioGroupItem must be used within <RadioGroup>");
    }

    const isChecked = context.value === value;
    const isDisabled = disabled ?? context.disabled;

    return (
      <UnstyledButton
        ref={ref}
        type="button"
        role="radio"
        aria-checked={isChecked}
        data-state={isChecked ? "checked" : "unchecked"}
        disabled={isDisabled}
        tabIndex={isChecked || context.value === undefined ? 0 : -1}
        className={cn(classes.item, className)}
        onClick={(event) => {
          onClick?.(event);
          context.setValue(value);
        }}
        onKeyDown={createScopedKeydownHandler({
          siblingSelector: '[role="radio"]',
          parentSelector: '[role="radiogroup"]',
          activateOnFocus: true,
          loop: true,
          orientation: "vertical",
          onKeyDown,
        })}
        {...props}
      >
        <Radio.Indicator size="xs" checked={isChecked} disabled={isDisabled} style={ACCENT_MARK} />
      </UnstyledButton>
    );
  },
);

RadioGroupItem.displayName = "RadioGroupItem";

type RadioGroupSegmentedProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "defaultValue" | "onChange" | "dir"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  disabled?: boolean;
};

/**
 * A segmented-control style radio group where each item renders as a small
 * toggle button rather than a radio circle.
 */
const RadioGroupSegmented = React.forwardRef<HTMLDivElement, RadioGroupSegmentedProps>(
  ({ value, defaultValue, onValueChange, children, ...props }, ref) => {
    // Mantine's SegmentedControl takes its options as data, so the items given as children are read for theirs.
    const data = React.Children.toArray(children)
      .filter((child) => React.isValidElement<RadioGroupSegmentedItemProps>(child))
      .map((child) => ({
        value: child.props.value,
        label: child.props.children,
        disabled: child.props.disabled,
      }));

    return (
      <SegmentedControl
        ref={ref}
        size="xs"
        data={data}
        value={value}
        defaultValue={defaultValue}
        onChange={onValueChange}
        {...props}
      />
    );
  },
);

RadioGroupSegmented.displayName = "RadioGroupSegmented";

type RadioGroupSegmentedItemProps = {
  value: string;
  disabled?: boolean;
  children?: React.ReactNode;
};

/** One option of a `RadioGroupSegmented`, which draws it; it renders nothing on its own. */
const RadioGroupSegmentedItem = (_props: RadioGroupSegmentedItemProps) => null;

export { RadioGroup, RadioGroupItem, RadioGroupSegmented, RadioGroupSegmentedItem };

// The theme gives a `Radio` the accent's contrast color for its dot, but not a bare indicator.
const ACCENT_MARK: MantineStyleProp = {
  "--radio-icon-color": "var(--mantine-primary-color-contrast)",
};
