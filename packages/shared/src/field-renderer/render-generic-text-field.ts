import Konva from "konva";

import { getSignatureFontFamily } from "../constants/pdf.ts";
import { FieldType } from "../records/enums.ts";
import { resolveFieldFontSize } from "../types/field-meta.ts";
import { getFieldMetaForType } from "../utils/field-meta-for-type.ts";
import { calculateOverflowLayout } from "./calculate-overflow-layout.ts";
import {
  createFieldHoverInteraction,
  konvaTextFill,
  konvaTextFontFamily,
  upsertFieldGroup,
  upsertFieldRect,
} from "./field-generic-items.ts";
import type { FieldToRender, RenderFieldElementOptions } from "./field-renderer.ts";
import { calculateFieldPosition } from "./field-renderer.ts";

const DEFAULT_TEXT_X_PADDING = 6;

const GENERIC_TEXT_FIELD_META_TYPES = ["initials", "name", "email", "date", "text"] as const;

/**
 * Fields whose value is known in advance, so it is never cut off by a field drawn too small.
 */
const OVERFLOWING_FIELD_TYPES: ReadonlySet<FieldType> = new Set([FieldType.EMAIL, FieldType.DATE]);

const upsertFieldText = (field: FieldToRender, options: RenderFieldElementOptions) => {
  const { pageWidth, pageHeight, mode = "edit", pageLayer, translations } = options;

  const { fieldX, fieldY, fieldWidth, fieldHeight } = calculateFieldPosition(
    field,
    pageWidth,
    pageHeight,
  );

  const fieldMeta = getFieldMetaForType(field.fieldMeta, GENERIC_TEXT_FIELD_META_TYPES);
  const isHandwriting = fieldMeta?.type === "initials" && fieldMeta.fontFamily === "handwriting";

  const fieldTypeName = translations?.[field.type] || field.type;

  const fieldText: Konva.Text =
    pageLayer.findOne(`#${field.renderId}-text`) ||
    new Konva.Text({
      id: `${field.renderId}-text`,
      name: "field-text",
      listening: false,
    });

  // Calculate text positioning based on alignment
  const textX = 0;
  const textY = 0;
  const textFontSize = resolveFieldFontSize(fieldMeta);

  // The field name or label is centered until the field is filled in. When exporting, an empty
  // field is left blank.
  const isLabel = !field.inserted;
  const label = mode === "export" ? "" : fieldMeta?.label || fieldTypeName;
  const textToRender = isLabel ? label : field.customText;
  const textAlign: "center" | "left" = isLabel ? "center" : "left";

  const textFontFamily = isHandwriting ? getSignatureFontFamily(textToRender) : konvaTextFontFamily;

  // Only a value may overflow, not the field's name.
  const canOverflow = !isLabel && OVERFLOWING_FIELD_TYPES.has(field.type);

  const overflowLayout = calculateOverflowLayout({
    canOverflow,
    textToRender,
    fontSize: textFontSize,
    fontFamily: textFontFamily,
    textAlign,
    baseX: textX + DEFAULT_TEXT_X_PADDING,
    baseY: textY,
    baseWidth: fieldWidth - DEFAULT_TEXT_X_PADDING * 2,
    baseHeight: fieldHeight,
    groupX: fieldX,
    groupY: fieldY,
    pageWidth,
    pageHeight,
  });

  // Note: Do not use native text padding since it's uniform.
  // We only want to have padding on the left and right hand sides.
  fieldText.setAttrs({
    x: overflowLayout.x,
    y: overflowLayout.y,
    verticalAlign: overflowLayout.verticalAlign,
    wrap: overflowLayout.wrap,
    text: textToRender,
    fontSize: textFontSize,
    align: overflowLayout.textAlign,
    fontFamily: textFontFamily,
    fill: konvaTextFill,
    width: overflowLayout.width,
    height: overflowLayout.height,
  } satisfies Partial<Konva.TextConfig>);

  return {
    fieldText,
    canOverflow,
    textToRender,
    textFontSize,
    textFontFamily,
    textAlign,
  };
};

export const renderGenericTextFieldElement = (
  field: FieldToRender,
  options: RenderFieldElementOptions,
) => {
  const { mode = "edit", pageLayer, color } = options;
  const { pageWidth, pageHeight } = options;

  const isFirstRender = !pageLayer.findOne(`#${field.renderId}`);

  // Clear previous children and listeners to re-render fresh.
  const fieldGroup = upsertFieldGroup(field, options);
  fieldGroup.removeChildren();
  fieldGroup.off("transform");

  // Assign elements to group and any listeners that should only be run on initialization.
  if (isFirstRender) {
    pageLayer.add(fieldGroup);
  }

  // Render the field background and text.
  const fieldRect = upsertFieldRect(field, options);
  const { fieldText, canOverflow, textToRender, textFontSize, textFontFamily, textAlign } =
    upsertFieldText(field, options);

  fieldGroup.add(fieldRect);
  fieldGroup.add(fieldText);

  fieldGroup.on("transform", () => {
    const groupScaleX = fieldGroup.scaleX();
    const groupScaleY = fieldGroup.scaleY();

    // Adjust text scale so it doesn't change while group is resized.
    fieldText.scaleX(1 / groupScaleX);
    fieldText.scaleY(1 / groupScaleY);

    const rectWidth = fieldRect.width() * groupScaleX;
    const rectHeight = fieldRect.height() * groupScaleY;

    // During active transform, use crop dimensions (field bounds only).
    fieldText.x(DEFAULT_TEXT_X_PADDING);
    fieldText.y(0);
    fieldText.width(rectWidth - DEFAULT_TEXT_X_PADDING * 2);
    fieldText.height(rectHeight);
    fieldText.wrap("word");

    fieldGroup.getLayer()?.batchDraw();
  });

  fieldGroup.on("transformend", () => {
    fieldText.scaleX(1);
    fieldText.scaleY(1);

    const rectWidth = fieldRect.width();
    const rectHeight = fieldRect.height();

    // Recalculate overflow layout with new field dimensions.
    const newOverflowLayout = calculateOverflowLayout({
      canOverflow,
      textToRender,
      fontSize: textFontSize,
      fontFamily: textFontFamily,
      textAlign,
      baseX: DEFAULT_TEXT_X_PADDING,
      baseY: 0,
      baseWidth: rectWidth - DEFAULT_TEXT_X_PADDING * 2,
      baseHeight: rectHeight,
      groupX: fieldGroup.x(),
      groupY: fieldGroup.y(),
      pageWidth,
      pageHeight,
    });

    fieldText.x(newOverflowLayout.x);
    fieldText.y(newOverflowLayout.y);
    fieldText.width(newOverflowLayout.width);
    fieldText.height(newOverflowLayout.height);
    fieldText.wrap(newOverflowLayout.wrap);
    fieldText.verticalAlign(newOverflowLayout.verticalAlign);

    fieldGroup.getLayer()?.batchDraw();
  });

  // Handle export mode.
  if (mode === "export") {
    // Hide the rectangle.
    fieldRect.opacity(0);
  }

  if (color !== "readOnly" && mode !== "export") {
    createFieldHoverInteraction({ fieldGroup, fieldRect, options });
  }

  return {
    fieldGroup,
    isFirstRender,
  };
};
