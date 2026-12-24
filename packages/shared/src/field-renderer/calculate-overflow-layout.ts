import Konva from "konva";

type OverflowLayoutParams = {
  /**
   * Whether text too long for the field may run past its edges. Otherwise it is cropped to them.
   */
  canOverflow: boolean;

  /** The text content to render. Used to determine if text overflows the field bounds. */
  textToRender: string;

  /** Font size in pixels. */
  fontSize: number;

  /** CSS font family string. */
  fontFamily: string;

  /** Horizontal text alignment while the text fits. */
  textAlign: "left" | "center";

  /** Text x position within the group (e.g. padding offset). */
  baseX: number;

  /** Text y position within the group. */
  baseY: number;

  /** Text width at field bounds (fieldWidth minus any padding). */
  baseWidth: number;

  /** Text height at field bounds (fieldHeight). */
  baseHeight: number;

  /** Group x position on the page (fieldX from calculateFieldPosition). */
  groupX: number;

  /** Group y position on the page (fieldY from calculateFieldPosition). */
  groupY: number;

  /** Full page width in pixels. */
  pageWidth: number;

  /** Full page height in pixels. */
  pageHeight: number;
};

type OverflowLayoutResult = {
  x: number;
  y: number;
  width: number;
  height: number;
  wrap: "word" | "none";
  textAlign: "left" | "center";
  verticalAlign: "top" | "middle";
};

/**
 * Calculate layout metrics for the text within the field.
 *
 * Returns:
 * - exceedsWidth: whether the unwrapped text exceeds the field width
 * - exceedsHeightWhenWrapped: whether wrapping the text at field width exceeds the field height
 * - hasRoomForMoreThanOneLine: whether the field can fit 2+ lines of text
 */
const calculateLayout = ({
  textToRender,
  fontSize,
  fontFamily,
  baseWidth,
  baseHeight,
}: OverflowLayoutParams) => {
  // Measure the text without width constraint to get natural width and single-line height.
  const unwrappedNode = new Konva.Text({
    text: textToRender,
    fontSize,
    fontFamily,
  });

  const exceedsWidth = unwrappedNode.width() > baseWidth;
  const oneLineHeight = unwrappedNode.height();

  unwrappedNode.destroy();

  const hasRoomForMoreThanOneLine = baseHeight >= oneLineHeight * 2;

  // Measure the text wrapped at field width to check vertical overflow.
  const wrappedNode = new Konva.Text({
    text: textToRender,
    fontSize,
    fontFamily,
    width: baseWidth,
    wrap: "word",
  });

  const exceedsHeightWhenWrapped = wrappedNode.height() > baseHeight;

  wrappedNode.destroy();

  return { exceedsWidth, exceedsHeightWhenWrapped, hasRoomForMoreThanOneLine };
};

/**
 * Calculate overflow-aware text layout dimensions, for a Konva.Text setAttrs() call.
 *
 * Text which fits, or may not overflow, keeps the field's bounds. Otherwise the text node is
 * expanded towards the page's edge: to the right from a field with room for one line, and
 * downwards from a taller one, where the text wraps.
 */
export const calculateOverflowLayout = (params: OverflowLayoutParams): OverflowLayoutResult => {
  const { canOverflow, textAlign, baseX, baseY, baseWidth, baseHeight } = params;

  const fieldBounds = {
    x: baseX,
    y: baseY,
    width: baseWidth,
    height: baseHeight,
    textAlign,
    verticalAlign: "middle",
  } as const;

  if (!canOverflow) {
    return { ...fieldBounds, wrap: "word" };
  }

  const layout = calculateLayout(params);

  if (!layout.hasRoomForMoreThanOneLine) {
    if (!layout.exceedsWidth) {
      return { ...fieldBounds, wrap: "none" };
    }

    return {
      ...fieldBounds,
      width: params.pageWidth - params.groupX - baseX,
      wrap: "none",
      textAlign: "left",
    };
  }

  if (!layout.exceedsHeightWhenWrapped) {
    return { ...fieldBounds, wrap: "word" };
  }

  return {
    ...fieldBounds,
    height: params.pageHeight - params.groupY - baseY,
    wrap: "word",
    verticalAlign: "top",
  };
};
