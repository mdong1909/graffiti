import { describe, expect, it } from "vite-plus/test";

import { createFormDraft } from "./formDraft.ts";

const MINUTE = 60_000;

describe("createFormDraft", () => {
  it("gives back what was kept for ten minutes, then forgets it", () => {
    const draft = createFormDraft<string>();

    draft.keep("Roof repair", 0);

    expect(draft.read(10 * MINUTE - 1)).toBe("Roof repair");
    expect(draft.read(10 * MINUTE)).toBeUndefined();
    expect(draft.read(0)).toBeUndefined();
  });

  it("starts the ten minutes again each time it's kept", () => {
    const draft = createFormDraft<string>();

    draft.keep("Roof", 0);
    draft.keep("Roof repair", 8 * MINUTE);

    expect(draft.read(17 * MINUTE)).toBe("Roof repair");
  });

  it("has nothing once it's cleared", () => {
    const draft = createFormDraft<string>();

    draft.keep("Roof repair", 0);
    draft.clear();

    expect(draft.read(1)).toBeUndefined();
  });
});
