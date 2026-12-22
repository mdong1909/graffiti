import { toBuffer } from "@graffiti/server/buffer.ts";
import { customType } from "drizzle-orm/pg-core";

export const bytea = customType<{ data: Uint8Array<ArrayBuffer>; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (value) => toBuffer(value),
  fromDriver: (value) => new Uint8Array(value),
});
