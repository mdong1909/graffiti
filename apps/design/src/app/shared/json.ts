/** A value that survives `JSON.stringify` unchanged. */
export type JsonValue = string | number | boolean | null | Array<JsonValue> | JsonObject;

export type JsonObject = { [key: string]: JsonValue };

/**
 * Parses any value into JSON: `undefined`, functions and symbols become `null`, and other
 * objects keep their own enumerable fields.
 */
export function toJson(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (Array.isArray(value)) {
    return value.map(toJson);
  }
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, toJson(field)]));
  }
  return null;
}
