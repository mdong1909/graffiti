import { clsx } from "clsx";
import { OTPInput, OTPInputContext } from "input-otp";
import { useContext } from "react";
import type { ComponentPropsWithRef } from "react";

import classes from "./code-input.module.css";

type CodeInputProps = Omit<
  ComponentPropsWithRef<typeof OTPInput>,
  "render" | "children" | "maxLength" | "containerClassName"
> & {
  /** How many characters the code has. */
  length: number;
  /** Draws the characters as one joined field rather than apart. */
  joined?: boolean;
  slotClassName?: string;
};

/**
 * A one-time code, a character to a box. input-otp keeps one hidden input behind them, which takes a pasted or
 * autofilled code whole; Mantine's `PinInput`, an input per character, does not.
 */
export const CodeInput = ({
  length,
  joined = false,
  slotClassName,
  className,
  ...props
}: CodeInputProps) => (
  <>
    {/* The library adds a `<style>` the CSP blocks unless something has this id. The module holds its rules instead. */}
    <span id="input-otp-style" hidden />
    <OTPInput
      {...props}
      maxLength={length}
      containerClassName={classes.container}
      className={clsx(classes.input, className)}
    >
      <div className={classes.slots} data-joined={joined || undefined}>
        {Array.from({ length }, (_, index) => (
          <CodeSlot key={index} index={index} className={slotClassName} />
        ))}
      </div>
    </OTPInput>
  </>
);

const CodeSlot = ({ index, className }: { index: number; className: string | undefined }) => {
  const { char, hasFakeCaret, isActive } = useContext(OTPInputContext).slots[index];

  return (
    <div data-active={isActive || undefined} className={clsx(classes.slot, className)}>
      {char}
      {hasFakeCaret && (
        <div className={classes.caretFrame}>
          <div className={classes.caret} />
        </div>
      )}
    </div>
  );
};
