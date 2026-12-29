import { describe, expect, it } from "vite-plus/test";

import { readContact } from "./read-contact";

describe("readContact", () => {
  it.each([
    [
      "Alex Example, Technician, Alex@example.com, +65 5550 0123",
      {
        name: "Alex Example",
        role: "Technician",
        email: "alex@example.com",
        phone: "+65 5550 0123",
      },
    ],
    [
      "Alex Example <alex@example.com>",
      { name: "Alex Example", role: "", email: "alex@example.com", phone: "" },
    ],
    [
      "Alex Example\nTechnician\n5550 0123",
      { name: "Alex Example", role: "Technician", email: "", phone: "5550 0123" },
    ],
    ["alex@example.com", { name: "", role: "", email: "alex@example.com", phone: "" }],
  ])("sorts %j into its parts", (text, expected) => {
    expect(readContact(text)).toEqual(expected);
  });
});
