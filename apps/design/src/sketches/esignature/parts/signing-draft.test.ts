import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { centerBox, describeMissing, moveBox, nextColorIndex, resizeBox } from "./signing-draft";
import type { Signer, SigningField } from "./signing-draft";

const signer = (id: string, changes: Partial<Signer> = {}): Signer => ({
  id,
  name: id,
  email: `${id}@example.com`,
  role: RecipientRole.SIGNER,
  colorIndex: 0,
  ...changes,
});

const field = (signerId: string, type: SigningField["type"]): SigningField => ({
  id: `${signerId}-${type}`,
  type,
  signerId,
  page: 1,
  x: 10,
  y: 10,
  width: 20,
  height: 5,
});

describe("describeMissing", () => {
  it("asks for someone who signs when everyone only gets a copy", () => {
    expect(describeMissing([signer("Pat", { role: RecipientRole.CC })], [])).toBe(
      "Add someone who signs",
    );
  });

  it("names everyone without a signature field, and not those who only get a copy", () => {
    const signers = [signer("Namey"), signer("Pat"), signer("Sam", { role: RecipientRole.CC })];

    expect(describeMissing(signers, [field("Namey", "date")])).toBe(
      "Add a signature field for Namey and Pat",
    );
  });

  it("asks for an email by the signer's place in the list when they have no name", () => {
    const signers = [signer("Namey"), signer("new", { name: "", email: "" })];

    expect(describeMissing(signers, [field("Namey", "signature")])).toBe(
      "Add an email for Signer 2",
    );
  });

  it("is null once everyone who signs has a signature field", () => {
    expect(describeMissing([signer("Namey")], [field("Namey", "signature")])).toBeNull();
  });
});

describe("field boxes", () => {
  const box = { x: 70, y: 90, width: 20, height: 5 };

  it("stop at the page's edges when moved", () => {
    expect(moveBox(box, 50, 50)).toEqual({ x: 80, y: 95, width: 20, height: 5 });
    expect(moveBox(box, -100, -100)).toEqual({ x: 0, y: 0, width: 20, height: 5 });
  });

  it("stop at the page's edges and a smallest size when resized", () => {
    expect(resizeBox(box, 50, 50)).toEqual({ x: 70, y: 90, width: 30, height: 10 });
    expect(resizeBox(box, -50, -50)).toEqual({ x: 70, y: 90, width: 3, height: 2 });
  });

  it("stay on the page when dropped at its corner", () => {
    expect(centerBox({ width: 20, height: 5 }, 0, 100)).toEqual({
      x: 0,
      y: 95,
      width: 20,
      height: 5,
    });
  });
});

describe("nextColorIndex", () => {
  it("reuses the color of someone removed", () => {
    expect(nextColorIndex([signer("a", { colorIndex: 0 }), signer("c", { colorIndex: 2 })])).toBe(
      1,
    );
  });
});
