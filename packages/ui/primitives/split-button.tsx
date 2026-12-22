import { Loader, VisuallyHidden } from "@mantine/core";
import { CaretDownIcon } from "@phosphor-icons/react";
import * as React from "react";

import { cn } from "../lib/utils";
import type { ButtonProps } from "./button";
import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";

import classes from "./split-button.module.css";

type SplitButtonContextValue = Pick<ButtonProps, "variant" | "size">;

const SplitButtonContext = React.createContext<SplitButtonContextValue>({});

const SplitButton = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & SplitButtonContextValue
>(({ className, children, variant = "default", size = "default", ...props }, ref) => {
  return (
    <SplitButtonContext.Provider value={{ variant, size }}>
      <div ref={ref} className={cn(classes.root, className)} {...props}>
        {children}
      </div>
    </SplitButtonContext.Provider>
  );
});

SplitButton.displayName = "SplitButton";

const SplitButtonAction = React.forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "variant" | "size">
>(({ className, children, ...props }, ref) => {
  const { variant, size } = React.useContext(SplitButtonContext);

  return (
    <Button
      ref={ref}
      variant={variant}
      size={size}
      className={cn(classes.action, className)}
      {...props}
    >
      {children}
    </Button>
  );
});

SplitButtonAction.displayName = "SplitButtonAction";

type SplitButtonDropdownProps = React.HTMLAttributes<HTMLDivElement> & {
  /**
   * Shows a spinner in place of the chevron and disables the menu, for an action from the menu that is still running.
   */
  loading?: boolean;
};

const SplitButtonDropdown = React.forwardRef<HTMLDivElement, SplitButtonDropdownProps>(
  ({ children, loading, ...props }, ref) => {
    const { variant, size } = React.useContext(SplitButtonContext);

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={variant} size={size} className={classes.toggle} disabled={loading}>
            {loading ? <Loader size={14} color="currentColor" /> : <CaretDownIcon size={16} />}

            <VisuallyHidden>More options</VisuallyHidden>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" {...props} ref={ref}>
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  },
);

SplitButtonDropdown.displayName = "SplitButtonDropdown";

const SplitButtonDropdownItem = DropdownMenuItem;

export { SplitButton, SplitButtonAction, SplitButtonDropdown, SplitButtonDropdownItem };
