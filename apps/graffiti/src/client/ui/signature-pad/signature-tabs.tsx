import { FloatingIndicator } from "@mantine/core";
import { clsx } from "clsx";
import * as React from "react";

import classes from "./signature-pad.module.css";

interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
}

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
  /** The selected tab's button, which the indicator sits under. */
  selectedTab: HTMLButtonElement | null;
  setSelectedTab: (tab: HTMLButtonElement | null) => void;
}

const TabsContext = React.createContext<TabsContextValue | undefined>(undefined);

function useTabs() {
  const context = React.useContext(TabsContext);
  if (!context) {
    throw new Error("useTabs must be used within a Tabs provider");
  }
  return context;
}

export function Tabs({
  defaultValue,
  value,
  onValueChange,
  children,
  className,
  ...props
}: TabsProps) {
  const [tabValue, setTabValue] = React.useState(defaultValue || "");
  const [selectedTab, setSelectedTab] = React.useState<HTMLButtonElement | null>(null);

  const handleValueChange = React.useCallback(
    (newValue: string) => {
      setTabValue(newValue);
      onValueChange?.(newValue);
    },
    [onValueChange],
  );

  const contextValue = React.useMemo(
    () => ({
      value: value !== undefined ? value : tabValue,
      onValueChange: handleValueChange,
      selectedTab,
      setSelectedTab,
    }),
    [value, tabValue, handleValueChange, selectedTab],
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={clsx(classes.tabs, className)} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function TabsList({ children, className, ...props }: TabsListProps) {
  const { selectedTab } = useTabs();
  const [list, setList] = React.useState<HTMLDivElement | null>(null);

  return (
    <div ref={setList} className={clsx(classes.tabList, className)} role="tablist" {...props}>
      {children}
      <FloatingIndicator
        target={selectedTab}
        parent={list}
        className={classes.tabIndicator}
        transitionDuration={200}
      />
    </div>
  );
}

interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export function TabsTrigger({ value, icon, children, className, ...props }: TabsTriggerProps) {
  const { value: selectedValue, onValueChange, setSelectedTab } = useTabs();
  const isSelected = selectedValue === value;

  return (
    <button
      ref={isSelected ? setSelectedTab : undefined}
      role="tab"
      type="button"
      aria-selected={isSelected}
      data-state={isSelected ? "active" : "inactive"}
      onClick={() => onValueChange(value)}
      className={clsx(classes.tab, className)}
      {...props}
    >
      {icon && <span className={classes.tabIconSlot}>{icon}</span>}
      {children}
    </button>
  );
}

interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  children: React.ReactNode;
}

export function TabsContent({ value, children, className, ...props }: TabsContentProps) {
  const { value: selectedValue } = useTabs();
  const isSelected = selectedValue === value;

  if (!isSelected) {
    return null;
  }

  return (
    <div
      role="tabpanel"
      data-state={isSelected ? "active" : "inactive"}
      className={clsx(classes.tabPanel, className)}
      {...props}
    >
      {children}
    </div>
  );
}
