import { OTPInput, OTPInputContext } from "input-otp";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./pin-input.module.css";

// input-otp stays: its one hidden input takes a pasted or autofilled code whole, which Mantine's PinInput, one input
// per digit, does not.
const PinInput = React.forwardRef<
  React.ElementRef<typeof OTPInput>,
  React.ComponentPropsWithoutRef<typeof OTPInput>
>(({ className, containerClassName, ...props }, ref) => (
  <>
    {/* The library adds a `<style>` the CSP blocks unless something has this id. The module holds its rules instead. */}
    <span id="input-otp-style" hidden />
    <OTPInput
      ref={ref}
      containerClassName={cn(classes.container, containerClassName)}
      className={cn(classes.input, className)}
      {...props}
    />
  </>
));

PinInput.displayName = "PinInput";

const PinInputGroup = React.forwardRef<
  React.ElementRef<"div">,
  React.ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn(classes.group, className)} {...props} />
));

PinInputGroup.displayName = "PinInputGroup";

const PinInputSlot = React.forwardRef<
  React.ElementRef<"div">,
  React.ComponentPropsWithoutRef<"div"> & { index: number }
>(({ index, className, ...props }, ref) => {
  const context = React.useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = context.slots[index];

  return (
    <div
      ref={ref}
      data-active={isActive || undefined}
      className={cn(classes.slot, className)}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <div className={classes.caretFrame}>
          <div className={classes.caret} />
        </div>
      )}
    </div>
  );
});

PinInputSlot.displayName = "PinInputSlot";

export { PinInput, PinInputGroup, PinInputSlot };
