type JsonPrimitive = string | number | boolean | null;

type JsonValue = JsonPrimitive | Array<JsonValue> | JsonObject;

export type JsonObject = {
  [key: string]: JsonValue | undefined;
};
