import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";

import { cn } from "../../lib/utils";

import classes from "./signature-pad.module.css";

export type SignaturePadColorPickerProps = {
  selectedColor: string;
  setSelectedColor: (color: string) => void;
  className?: string;
};

export const SignaturePadColorPicker = ({
  selectedColor,
  setSelectedColor,
  className,
}: SignaturePadColorPickerProps) => {
  return (
    <div className={cn(classes.colorPicker, className)}>
      <Select defaultValue={selectedColor} onValueChange={(value) => setSelectedColor(value)}>
        <SelectTrigger className={classes.colorPickerTrigger}>
          <SelectValue placeholder="" />
        </SelectTrigger>

        <SelectContent className={classes.colorPickerContent} align="end">
          <SelectItem value="black">
            <div className={classes.colorOption}>
              <div className={classes.swatch} data-color="black" />
              Black
            </div>
          </SelectItem>

          <SelectItem value="red">
            <div className={classes.colorOption}>
              <div className={classes.swatch} data-color="red" />
              Red
            </div>
          </SelectItem>

          <SelectItem value="blue">
            <div className={classes.colorOption}>
              <div className={classes.swatch} data-color="blue" />
              Blue
            </div>
          </SelectItem>

          <SelectItem value="green">
            <div className={classes.colorOption}>
              <div className={classes.swatch} data-color="green" />
              Green
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};
