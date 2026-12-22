import type { ComboboxStore, FloatingPosition } from "@mantine/core";
import { CheckIcon, Combobox, Input, InputBase, Loader, useCombobox } from "@mantine/core";
import { useIsomorphicEffect, useUncontrolled } from "@mantine/hooks";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./select.module.css";

type SelectContextValue = {
  store: ComboboxStore;
  value: string;
  labels: Map<string, React.ReactNode>;
  disabled: boolean;
  controlProps: SelectControlProps;
  setPlacement: (placement: FloatingPosition) => void;
};

const SelectContext = React.createContext<SelectContextValue | null>(null);

// What `FormControl`'s Slot puts on the root; the trigger is the element they describe.
type SelectControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

export type SelectProps = SelectControlProps & {
  value?: string;
  defaultValue?: string;
  // Method syntax, as Radix had it, so callers can take a narrower string union such as an enum.
  onValueChange?(this: void, value: string): void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  children?: React.ReactNode;
};

const Select = ({
  value,
  defaultValue,
  onValueChange,
  open,
  defaultOpen,
  onOpenChange,
  disabled = false,
  name,
  children,
  id,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
}: SelectProps) => {
  const [current, setCurrent] = useUncontrolled({
    value,
    defaultValue,
    finalValue: "",
  });

  const [opened, setOpened] = useUncontrolled({
    value: open,
    defaultValue: defaultOpen,
    finalValue: false,
    onChange: onOpenChange,
  });

  const store = useCombobox({
    opened,
    onOpenedChange: setOpened,
    onDropdownClose: () => store.resetSelectedOption(),
  });

  // The options mount only while open, so on open the checked one is highlighted once they exist.
  React.useEffect(() => {
    if (!opened) {
      return;
    }

    const frame = requestAnimationFrame(() =>
      store.updateSelectedOptionIndex("active", { scrollIntoView: true }),
    );

    return () => cancelAnimationFrame(frame);
  }, [opened]);

  const [placement, setPlacement] = React.useState<FloatingPosition>("bottom-start");

  // Read from the item elements rather than the mounted options, so the trigger can show the picked
  // label while the dropdown is closed, during server rendering too.
  const labels = React.useMemo(() => collectItemLabels(children), [children]);

  const controlProps = React.useMemo(
    () => ({ id, "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid }),
    [id, ariaDescribedBy, ariaInvalid],
  );

  const context = React.useMemo(
    () => ({ store, value: current, labels, disabled, controlProps, setPlacement }),
    [store, current, labels, disabled, controlProps],
  );

  return (
    <SelectContext.Provider value={context}>
      <Combobox
        store={store}
        size="sm"
        position={placement}
        width="max-content"
        zIndex={1001}
        keepMounted={false}
        middlewares={{ flip: true, shift: true, size: { apply: matchTargetWidth } }}
        onOptionSubmit={(next) => {
          // Radix skips an unchanged value; some callers rely on picking the current one being a no-op.
          if (next !== current) {
            setCurrent(next);
            onValueChange?.(next);
          }

          store.closeDropdown();
        }}
      >
        {children}
        {name && <Combobox.HiddenInput name={name} value={current} />}
      </Combobox>
    </SelectContext.Provider>
  );
};

type SelectTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
};

const SelectTrigger = React.forwardRef<HTMLButtonElement, SelectTriggerProps>(
  ({ className, children, loading, disabled, onClick, onKeyDown, ...props }, ref) => {
    const { store, disabled: isRootDisabled, controlProps } = useSelectContext();

    const isDisabled = Boolean(loading || disabled || isRootDisabled);

    const isInvalid = props["aria-invalid"] ?? controlProps["aria-invalid"];

    return (
      <Combobox.Target targetType="button" withExpandedAttribute>
        <InputBase
          ref={ref}
          component="button"
          type="button"
          size="sm"
          pointer
          className={className}
          classNames={{ input: classes.trigger }}
          disabled={isDisabled}
          aria-disabled={isDisabled || undefined}
          data-state={store.dropdownOpened ? "open" : "closed"}
          error={isInvalid === true || isInvalid === "true"}
          rightSection={loading ? <Loader size={14} /> : <Combobox.Chevron />}
          rightSectionPointerEvents="none"
          {...controlProps}
          {...props}
          onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
            // The dialog closes on a window Escape listener; an open dropdown takes the key first.
            if (
              event.key === "Escape" &&
              event.currentTarget.getAttribute("aria-expanded") === "true"
            ) {
              event.stopPropagation();
            }

            onKeyDown?.(event);
          }}
          onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
            onClick?.(event);

            if (!event.defaultPrevented) {
              store.toggleDropdown();
            }
          }}
        >
          {loading ? null : children}
        </InputBase>
      </Combobox.Target>
    );
  },
);

SelectTrigger.displayName = "SelectTrigger";

type SelectValueProps = Omit<React.HTMLAttributes<HTMLSpanElement>, "placeholder"> & {
  placeholder?: React.ReactNode;
};

const SelectValue = React.forwardRef<HTMLSpanElement, SelectValueProps>(
  ({ className, children, placeholder, ...props }, ref) => {
    const { value, labels } = useSelectContext();

    const label = children ?? (value ? labels.get(value) : undefined);

    if (!value && label === undefined) {
      return (
        <Input.Placeholder
          component="span"
          ref={ref}
          className={cn(classes.value, className)}
          {...props}
        >
          {placeholder}
        </Input.Placeholder>
      );
    }

    return (
      <span ref={ref} className={cn(classes.value, className)} {...props}>
        {label}
      </span>
    );
  },
);

SelectValue.displayName = "SelectValue";

type SelectContentProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Kept for the Radix-era callers: the dropdown always sits beside the trigger. */
  position?: "popper" | "item-aligned";
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
};

const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  (
    { className, children, position: _position, side = "bottom", align = "start", ...props },
    ref,
  ) => {
    const { setPlacement } = useSelectContext();

    useIsomorphicEffect(() => {
      setPlacement(align === "center" ? side : `${side}-${align}`);
    }, [side, align, setPlacement]);

    return (
      <Combobox.Dropdown ref={ref} className={cn(classes.content, className)} {...props}>
        <Combobox.Options className={classes.options}>{children}</Combobox.Options>
      </Combobox.Dropdown>
    );
  },
);

SelectContent.displayName = "SelectContent";

const SelectGroup = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => <div ref={ref} role="group" {...props} />,
);

SelectGroup.displayName = "SelectGroup";

const SelectLabel = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn(classes.label, className)} {...props} />
  ),
);

SelectLabel.displayName = "SelectLabel";

type SelectItemProps = Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  value: string;
  disabled?: boolean;
};

const SelectItem = React.forwardRef<HTMLDivElement, SelectItemProps>(
  ({ className, children, value, disabled, ...props }, ref) => {
    const { value: current } = useSelectContext();

    const isChecked = current === value;

    return (
      <Combobox.Option
        ref={ref}
        value={value}
        disabled={disabled}
        active={isChecked}
        aria-selected={isChecked}
        data-state={isChecked ? "checked" : "unchecked"}
        className={cn(classes.item, className)}
        {...props}
      >
        {isChecked ? (
          <CheckIcon className={classes.check} aria-hidden />
        ) : (
          <span className={classes.check} aria-hidden />
        )}
        <span className={classes.itemText}>{children}</span>
      </Combobox.Option>
    );
  },
);

SelectItem.displayName = "SelectItem";

export { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue };

const useSelectContext = () => {
  const context = React.useContext(SelectContext);

  if (!context) {
    throw new Error("Select parts must be rendered inside <Select>");
  }

  return context;
};

// Radix's popper content: at least as wide as the trigger, wider when an option needs it.
const matchTargetWidth = ({
  rects,
  elements,
}: {
  rects: { reference: { width: number } };
  elements: { floating: HTMLElement };
}) => {
  elements.floating.style.minWidth = `${rects.reference.width}px`;
};

const collectItemLabels = (node: React.ReactNode, labels = new Map<string, React.ReactNode>()) => {
  React.Children.forEach(node, (child) => {
    if (!React.isValidElement<{ value?: unknown; children?: React.ReactNode }>(child)) {
      return;
    }

    if (child.type === SelectItem && typeof child.props.value === "string") {
      labels.set(child.props.value, child.props.children);
      return;
    }

    collectItemLabels(child.props.children, labels);
  });

  return labels;
};
