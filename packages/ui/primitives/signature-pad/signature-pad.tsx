import { DocumentSignatureType } from "@graffiti/shared/constants/document.ts";
import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { CloudArrowUpIcon, KeyboardIcon, SignatureIcon } from "@phosphor-icons/react";
import type { HTMLAttributes } from "react";
import { useState } from "react";
import { match } from "ts-pattern";

import { cn } from "../../lib/utils";
import { SignaturePadDraw } from "./signature-pad-draw";
import { SignaturePadType } from "./signature-pad-type";
import { SignaturePadUpload } from "./signature-pad-upload";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./signature-tabs";

import classes from "./signature-pad.module.css";

type SignaturePadValue = {
  type: DocumentSignatureType;
  value: string;
};

export type SignaturePadProps = Omit<HTMLAttributes<HTMLCanvasElement>, "onChange"> & {
  fullName?: string;
  value?: string;
  onChange?: (_value: SignaturePadValue) => void;

  disabled?: boolean;

  typedSignatureEnabled?: boolean;
  uploadSignatureEnabled?: boolean;
  drawSignatureEnabled?: boolean;

  onValidityChange?: (isValid: boolean) => void;
};

export const SignaturePad = ({
  fullName,
  value = "",
  onChange,
  disabled = false,
  typedSignatureEnabled = true,
  uploadSignatureEnabled = true,
  drawSignatureEnabled = true,
}: SignaturePadProps) => {
  const [imageSignature, setImageSignature] = useState(isBase64Image(value) ? value : "");
  const [drawSignature, setDrawSignature] = useState(isBase64Image(value) ? value : "");
  const [typedSignature, setTypedSignature] = useState(isBase64Image(value) ? "" : value);

  /**
   * This is cooked.
   *
   * Get the first enabled tab that has a signature if possible, otherwise just get
   * the first enabled tab.
   */
  const [tab, setTab] = useState(
    ((): "draw" | "text" | "image" => {
      // First passthrough to check to see if there's a signature for a given tab.
      if (drawSignatureEnabled && drawSignature) {
        return "draw";
      }

      if (typedSignatureEnabled && typedSignature) {
        return "text";
      }

      if (uploadSignatureEnabled && imageSignature) {
        return "image";
      }

      // Second passthrough to just select the first avaliable tab.
      if (drawSignatureEnabled) {
        return "draw";
      }

      if (typedSignatureEnabled) {
        return "text";
      }

      if (uploadSignatureEnabled) {
        return "image";
      }

      throw new Error("No signature enabled");
    })(),
  );

  const onImageSignatureChange = (value: string) => {
    setImageSignature(value);

    onChange?.({
      type: DocumentSignatureType.UPLOAD,
      value,
    });
  };

  const onDrawSignatureChange = (value: string) => {
    setDrawSignature(value);

    onChange?.({
      type: DocumentSignatureType.DRAW,
      value,
    });
  };

  const onTypedSignatureChange = (value: string) => {
    setTypedSignature(value);

    onChange?.({
      type: DocumentSignatureType.TYPE,
      value,
    });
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

  if (!drawSignatureEnabled && !typedSignatureEnabled && !uploadSignatureEnabled) {
    return null;
  }

  return (
    <Tabs
      defaultValue={tab}
      className={cn(disabled && classes.disabled)}
      onValueChange={(value) => onTabChange(parseOneOf(["draw", "text", "image"], value))}
    >
      <TabsList>
        {drawSignatureEnabled && (
          <TabsTrigger value="draw">
            <SignatureIcon size={24} className={classes.tabIcon} />
            Draw
          </TabsTrigger>
        )}

        {typedSignatureEnabled && (
          <TabsTrigger value="text">
            <KeyboardIcon size={24} className={classes.tabIcon} />
            Type
          </TabsTrigger>
        )}

        {uploadSignatureEnabled && (
          <TabsTrigger value="image">
            <CloudArrowUpIcon size={24} className={classes.tabIcon} />
            Upload
          </TabsTrigger>
        )}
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
        className={cn(classes.panel, imageSignature && classes.panelFilled)}
      >
        <SignaturePadUpload value={imageSignature} onChange={onImageSignatureChange} />
      </TabsContent>
    </Tabs>
  );
};
