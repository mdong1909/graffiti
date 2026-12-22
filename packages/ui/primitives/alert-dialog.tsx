import * as React from "react";

import type { ButtonProps } from "./button";
import { Button } from "./button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./dialog";

const AlertDialog = Dialog;

/** A dialog that asks to confirm: only its actions close it, not the close button or a press outside. */
const AlertDialogContent = React.forwardRef<
  HTMLElement,
  React.ComponentPropsWithoutRef<typeof DialogContent>
>((props, ref) => (
  <DialogContent
    ref={ref}
    hideClose
    onInteractOutside={(event) => event.preventDefault()}
    {...props}
  />
));

AlertDialogContent.displayName = "AlertDialogContent";

const AlertDialogHeader = DialogHeader;

const AlertDialogFooter = DialogFooter;

const AlertDialogTitle = DialogTitle;

const AlertDialogDescription = DialogDescription;

const AlertDialogAction = React.forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => (
  <DialogClose asChild>
    <Button ref={ref} type="button" {...props} />
  </DialogClose>
));

AlertDialogAction.displayName = "AlertDialogAction";

const AlertDialogCancel = React.forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => (
  <DialogClose asChild>
    <Button ref={ref} type="button" variant="outline" {...props} />
  </DialogClose>
));

AlertDialogCancel.displayName = "AlertDialogCancel";

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
};
