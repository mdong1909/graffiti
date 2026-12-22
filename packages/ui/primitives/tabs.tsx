import { Tabs as MantineTabs } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import type { ReactNode } from "react";
import * as React from "react";

import { cn } from "../lib/utils";
import { Slot } from "./slot";

import classes from "./tabs.module.css";

type TabsProps = Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "dir"> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

const TabsValueContext = React.createContext<string | null>(null);

// Radix took `""` as a tab's value (an "All" tab); Mantine refuses it, so it travels as this instead.
const EMPTY_VALUE = "__empty__";

const toMantineValue = (value: string) => (value === "" ? EMPTY_VALUE : value);

const fromMantineValue = (value: string) => (value === EMPTY_VALUE ? "" : value);

// Radix's API on Mantine's tabs. The selected value is tracked here as well, so each trigger can carry Radix's
// `data-state`, which the E2E fixtures read.
const Tabs = React.forwardRef<HTMLDivElement, TabsProps>(
  ({ value, defaultValue, onValueChange, className, children, ...props }, ref) => {
    const [selected, setSelected] = useUncontrolled<string | null>({
      value,
      defaultValue,
      finalValue: null,
      onChange: (next) => {
        if (next !== null) {
          onValueChange?.(fromMantineValue(next));
        }
      },
    });

    return (
      <TabsValueContext.Provider value={selected}>
        <MantineTabs
          ref={ref}
          unstyled
          keepMounted={false}
          value={selected === null ? null : toMantineValue(selected)}
          onChange={(next) => setSelected(next === null ? null : fromMantineValue(next))}
          className={className}
          {...props}
        >
          {children}
        </MantineTabs>
      </TabsValueContext.Provider>
    );
  },
);

Tabs.displayName = "Tabs";

const TabsList = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <MantineTabs.List ref={ref} className={cn(classes.list, className)} {...props}>
      {children}
    </MantineTabs.List>
  ),
);

TabsList.displayName = "TabsList";

type TabsTriggerProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value"> & {
  value: string;

  /** Draws the tab on its one child, such as a `Link`, instead of a `<button>`. */
  asChild?: boolean;
};

const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ value, asChild = false, className, children, ...props }, ref) => {
    const selected = React.useContext(TabsValueContext);

    const shared = {
      value: toMantineValue(value),
      className: cn(classes.trigger, className),
      "data-state": selected === value ? "active" : "inactive",
    };

    if (asChild) {
      const child = React.Children.only(children);

      if (!React.isValidElement<{ children?: ReactNode }>(child)) {
        return null;
      }

      return (
        <MantineTabs.Tab
          {...shared}
          {...props}
          renderRoot={({ children: inner, ...rootProps }: React.HTMLAttributes<HTMLElement>) => (
            <Slot {...rootProps}>{React.cloneElement(child, undefined, inner)}</Slot>
          )}
        >
          {child.props.children}
        </MantineTabs.Tab>
      );
    }

    return (
      <MantineTabs.Tab ref={ref} {...shared} {...props}>
        {children}
      </MantineTabs.Tab>
    );
  },
);

TabsTrigger.displayName = "TabsTrigger";

type TabsContentProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string;
};

const TabsContent = React.forwardRef<HTMLDivElement, TabsContentProps>(
  ({ value, className, children, ...props }, ref) => {
    const selected = React.useContext(TabsValueContext);

    return (
      <MantineTabs.Panel
        ref={ref}
        value={toMantineValue(value)}
        className={cn(classes.content, className)}
        data-state={selected === value ? "active" : "inactive"}
        {...props}
      >
        {children}
      </MantineTabs.Panel>
    );
  },
);

TabsContent.displayName = "TabsContent";

export { Tabs, TabsContent, TabsList, TabsTrigger };
