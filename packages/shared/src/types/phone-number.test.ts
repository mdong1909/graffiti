import { describe, expect, it } from "vite-plus/test";

import { ZPhoneNumberSchema } from "./phone-number";

describe("ZPhoneNumberSchema", () => {
  it("keeps a whole number", () => {
    expect(ZPhoneNumberSchema.parse("+6500000001")).toBe("+6500000001");
  });

  it.each(["", "+65"])("asks for a number when there is none (%j)", (value) => {
    expect(ZPhoneNumberSchema.safeParse(value).error?.issues).toMatchObject([
      { message: "Please enter a phone number." },
    ]);
  });

  it.each(["+65000", "+99900000001", "00000001", "+65 0000 0001", "+6500000001<script>"])(
    "refuses %s",
    (value) => {
      expect(ZPhoneNumberSchema.safeParse(value).success).toBe(false);
    },
  );
});
