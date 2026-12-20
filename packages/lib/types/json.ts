export type JsonPrimitive = string | number | boolean | null;

export type JsonValue = JsonPrimitive | Array<JsonValue> | JsonObject;

export type JsonObject = {
  [key: string]: JsonValue | undefined;
};
