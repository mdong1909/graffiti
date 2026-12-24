import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { CloudArrowUpIcon, KeyboardIcon, SignatureIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import type { HTMLAttributes } from "react";
import { useState } from "react";
import { match } from "ts-pattern";

import { SignaturePadDraw } from "./signature-pad-draw";
import { SignaturePadType } from "./signature-pad-type";
import { SignaturePadUpload } from "./signature-pad-upload";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./signature-tabs";

import classes from "./signature-pad.module.css";

export type SignaturePadProps = Omit<HTMLAttributes<HTMLCanvasElement>, "onChange"> & {
  fullName?: string;
  value?: string;
  onChange?: (value: string) => void;

  disabled?: boolean;

  onValidityChange?: (isValid: boolean) => void;
};

export const SignaturePad = ({
  fullName,
  value = "",
  onChange,
  disabled = false,
}: SignaturePadProps) => {
  const [imageSignature, setImageSignature] = useState(isBase64Image(value) ? value : "");
  const [drawSignature, setDrawSignature] = useState(isBase64Image(value) ? value : "");
  const [typedSignature, setTypedSignature] = useState(isBase64Image(value) ? "" : value);

  // Drawn unless there is a typed signature. An uploaded one also opens as drawn, where it can be drawn over.
  const [tab, setTab] = useState<"draw" | "text" | "image">(typedSignature ? "text" : "draw");

  const onImageSignatureChange = (value: string) => {
    setImageSignature(value);

    onChange?.(value);
  };

  const onDrawSignatureChange = (value: string) => {
    setDrawSignature(value);

    onChange?.(value);
  };

  const onTypedSignatureChange = (value: string) => {
    setTypedSignature(value);

    onChange?.(value);
  };

  const onTabChange = (value: "draw" | "text" | "image") => {
    if (disabled) {
      return;
    }

    setTab(value);

    match(value)
      .with("draw", () => {
        onDrawSignatureChange(drawSignature);
      })
      .with("text", () => {
        onTypedSignatureChange(typedSignature);
      })
      .with("image", () => {
        onImageSignatureChange(imageSignature);
      })
      .exhaustive();
  };

  return (
    <Tabs
      defaultValue={tab}
      className={clsx(disabled && classes.disabled)}
      onValueChange={(value) => onTabChange(parseOneOf(["draw", "text", "image"], value))}
    >
      <TabsList>
        <TabsTrigger value="draw">
          <SignatureIcon size={24} className={classes.tabIcon} />
          Draw
        </TabsTrigger>

        <TabsTrigger value="text">
          <KeyboardIcon size={24} className={classes.tabIcon} />
          Type
        </TabsTrigger>

        <TabsTrigger value="image">
          <CloudArrowUpIcon size={24} className={classes.tabIcon} />
          Upload
        </TabsTrigger>
      </TabsList>

      <TabsContent value="draw" className={classes.panel}>
        <SignaturePadDraw
          className={classes.fill}
          onChange={onDrawSignatureChange}
          value={drawSignature}
        />
      </TabsContent>

      <TabsContent value="text" className={classes.panel}>
        <SignaturePadType
          value={typedSignature}
          defaultValue={fullName}
          onChange={onTypedSignatureChange}
        />
      </TabsContent>

      <TabsContent
        value="image"
        className={clsx(classes.panel, imageSignature && classes.panelFilled)}
      >
        <SignaturePadUpload value={imageSignature} onChange={onImageSignatureChange} />
      </TabsContent>
    </Tabs>
  );
};
