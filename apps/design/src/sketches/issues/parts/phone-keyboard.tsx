import {
  ArrowFatUpIcon,
  BackspaceIcon,
  CaretDownIcon,
  CaretUpIcon,
  CheckIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./phone-typing.module.css";

type PhoneKeyboardProps = {
  onDone: () => void;
};

/** A drawing of an iPhone's keyboard, as tall as the real one, with the bar Safari puts over it. */
export const PhoneKeyboard = ({ onDone }: PhoneKeyboardProps) => (
  // Pressing a key leaves the caret in the field, as a real one does.
  <div className={classes.keyboard} onMouseDown={(event) => event.preventDefault()}>
    <div className={classes.accessory}>
      <CaretUpIcon size={18} />
      <CaretDownIcon size={18} />
      <button
        type="button"
        className={classes.done}
        aria-label="Put away keyboard"
        onClick={onDone}
      >
        <CheckIcon size={18} />
      </button>
    </div>
    <div className={classes.keys} aria-hidden>
      <KeyRow keys="qwertyuiop" />
      <KeyRow keys="asdfghjkl" isInset />
      <KeyRow
        keys="zxcvbnm"
        before={<ArrowFatUpIcon size={18} />}
        after={<BackspaceIcon size={18} />}
      />
      <div className={classes.row}>
        <span className={classes.wideKey}>123</span>
        <span className={classes.space}>space</span>
        <span className={classes.wideKey}>return</span>
      </div>
    </div>
  </div>
);

type KeyRowProps = {
  keys: string;
  isInset?: boolean;
  before?: ReactNode;
  after?: ReactNode;
};

const KeyRow = ({ keys, isInset, before, after }: KeyRowProps) => (
  <div className={classes.row} data-inset={isInset || undefined}>
    {before && <span className={classes.sideKey}>{before}</span>}
    {keys.split("").map((key) => (
      <span key={key} className={classes.key}>
        {key}
      </span>
    ))}
    {after && <span className={classes.sideKey}>{after}</span>}
  </div>
);
