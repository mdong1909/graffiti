export const SIGNATURE_CANVAS_DPI = 2;
export const SIGNATURE_MIN_COVERAGE_THRESHOLD = 0.01;

const PNG_DATA_URL_PREFIX = "data:image/png;base64,";

export const isBase64Image = (value: string) => value.startsWith(PNG_DATA_URL_PREFIX);
