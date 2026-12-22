import { getNonce } from "get-nonce";
import type { HTMLAttributes } from "react";
import { useEffect, useState } from "react";
import { HexColorInput, HexColorPicker, setNonce } from "react-colorful";

import { cn } from "../lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

import classes from "./color-picker.module.css";

export type ColorPickerProps = {
  disabled?: boolean;
  value: string;
  defaultValue?: string;
  onChange: (color: string) => void;

  trigger?: React.ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "onChange">;

export const ColorPicker = ({
  className,
  disabled = false,
  value,
  defaultValue = "#000000",
  onChange,
  trigger,
  ...props
}: ColorPickerProps) => {
  const externalColor = value || defaultValue;

  const [color, setColor] = useState(externalColor);
  const [inputColor, setInputColor] = useState(externalColor);
  const [isOpen, setIsOpen] = useState(false);
  const [previousExternalColor, setPreviousExternalColor] = useState(externalColor);
  const [wasOpen, setWasOpen] = useState(isOpen);

  // External value changes are ignored while open so they do not fight the user's edits.
  if (externalColor !== previousExternalColor || isOpen !== wasOpen) {
    setPreviousExternalColor(externalColor);
    setWasOpen(isOpen);

    if (!isOpen) {
      setColor(externalColor);
      setInputColor(externalColor);
    }
  }

  const onColorChange = (newColor: string) => {
    setColor(newColor);
    setInputColor(newColor);
    onChange(newColor);
  };

  const onInputChange = (newColor: string) => {
    setInputColor(newColor);
  };

  const onInputBlur = () => {
    setColor(inputColor);
    onChange(inputColor);
  };

  // `UiProvider` holds the page's nonce. The picker adds its `<style>` when the popover opens, after this.
  useEffect(() => {
    const nonce = getNonce();

    if (nonce) {
      setNonce(nonce);
    }
  }, []);

  // A custom trigger is rendered as is, so it cannot be told it is disabled
  // the way the default button is. Refusing to open covers either trigger.
  const onOpenChange = (open: boolean) => {
    if (open && disabled) {
      return;
    }

    setIsOpen(open);
  };

  return (
    <Popover open={isOpen} onOpenChange={onOpenChange}>
      {trigger ? (
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      ) : (
        <PopoverTrigger asChild>
          <button type="button" disabled={disabled} className={classes.trigger}>
            <div className={classes.swatch} style={{ backgroundColor: color }} />
          </button>
        </PopoverTrigger>
      )}

      <PopoverContent className={classes.content}>
        <HexColorPicker
          className={cn(classes.picker, className)}
          color={color}
          onChange={onColorChange}
          aria-disabled={disabled}
          {...props}
        />

        <HexColorInput
          className={classes.input}
          color={inputColor}
          onChange={onInputChange}
          onBlur={onInputBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onInputBlur();
            }
          }}
          disabled={disabled}
        />
      </PopoverContent>
    </Popover>
  );
};
