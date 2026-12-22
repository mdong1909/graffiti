import type Konva from "konva";
import { match } from "ts-pattern";

import type { TRecipientColor } from "../recipient-colors.ts";
import { FieldType } from "../records/enums.ts";
import type { FieldCanvasStyleCache } from "./field-canvas-style.ts";
import { resolveFieldCanvasStyle } from "./field-canvas-style.ts";
import type { FieldRenderMode, FieldToRender } from "./field-renderer.ts";
import { renderCheckboxFieldElement } from "./render-checkbox-field.ts";
import { renderDropdownFieldElement } from "./render-dropdown-field.ts";
import { renderGenericTextFieldElement } from "./render-generic-text-field.ts";
import { renderRadioFieldElement } from "./render-radio-field.ts";
import { renderSignatureFieldElement } from "./render-signature-field.ts";

type RenderFieldOptions = {
  field: FieldToRender;
  pageLayer: Konva.Layer;
  pageWidth: number;
  pageHeight: number;

  color?: TRecipientColor;

  translations: Record<FieldType, string> | null;

  mode: FieldRenderMode;

  scale: number;
  editable?: boolean;
  fieldCanvasStyleCache?: FieldCanvasStyleCache;
};

export const renderField = ({
  field,
  translations,
  pageLayer,
  pageWidth,
  pageHeight,
  mode,
  scale,
  editable,
  color,
  fieldCanvasStyleCache,
}: RenderFieldOptions) => {
  const options = {
    pageLayer,
    pageWidth,
    pageHeight,
    translations,
    mode,
    color,
    editable,
    scale,
    fieldCanvasStyle: resolveFieldCanvasStyle(field, mode, fieldCanvasStyleCache),
  };

  // If the generic text field element array changes, update the `GenericTextFieldTypeMetas` type
  return match(field.type)
    .with(
      FieldType.INITIALS,
      FieldType.NAME,
      FieldType.EMAIL,
      FieldType.DATE,
      FieldType.TEXT,
      FieldType.NUMBER,
      () => renderGenericTextFieldElement(field, options),
    )
    .with(FieldType.CHECKBOX, () => renderCheckboxFieldElement(field, options))
    .with(FieldType.RADIO, () => renderRadioFieldElement(field, options))
    .with(FieldType.DROPDOWN, () => renderDropdownFieldElement(field, options))
    .with(FieldType.SIGNATURE, () => renderSignatureFieldElement(field, options))
    .with(FieldType.FREE_SIGNATURE, () => {
      throw new Error("Free signature fields are not supported");
    })
    .exhaustive();
};
