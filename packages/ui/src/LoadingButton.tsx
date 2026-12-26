import { useLooksBusy } from "@graffiti/client/loading/useLooksBusy.ts";
import { Button } from "@mantine/core";
import type { ButtonProps } from "@mantine/core";
import type { ComponentPropsWithRef } from "react";

export type LoadingButtonProps = ButtonProps &
  Omit<ComponentPropsWithRef<"button">, keyof ButtonProps> & {
    /**
     * What it says while it works, the label's verb with an ellipsis: "Saving…". Undefined keeps the
     * label, for a shared component whose caller gave no words.
     */
    loadingLabel: string | undefined;
  };

/**
 * A button for an action that takes a moment. While `loading`, the tree takes its icon's place and
 * `loadingLabel` its words, both only once the action has run long enough to look busy
 * (`theme/loading.css`). Use it wherever a `Button` would get `loading`.
 */
export const LoadingButton = ({
  loading,
  loadingLabel,
  children,
  "aria-label": ariaLabel,
  ...props
}: LoadingButtonProps) => {
  const looksBusy = useLooksBusy(loading ?? false) && loadingLabel !== undefined;

  // An `aria-label` would hide the new words from screen readers.
  return (
    <Button {...props} loading={loading} aria-label={looksBusy ? undefined : ariaLabel}>
      {looksBusy ? loadingLabel : children}
    </Button>
  );
};
