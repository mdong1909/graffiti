// @vitest-environment happy-dom
import { CopyIcon } from "@phosphor-icons/react";
import { describe, expect, it } from "vite-plus/test";

import { ContextMenu } from "./ContextMenu.tsx";
import { fireEvent, render, screen } from "./testing-library.ts";

describe("ContextMenu", () => {
  it("gives focus back to what had it when it closes, so the keyboard keeps its place", () => {
    render(
      <ContextMenu actions={() => [{ group: "copy", label: "Copy id", icon: CopyIcon, copy: "a" }]}>
        <button type="button">A row</button>
      </ContextMenu>,
    );
    const row = screen.getByRole("button", { name: "A row" });
    row.focus();
    fireEvent.contextMenu(row);
    const item = screen.getByRole("menuitem", { name: "Copy id" });
    item.focus();

    fireEvent.keyDown(item, { key: "Escape" });

    expect(screen.queryByRole("menuitem")).toBeNull();
    expect(document.activeElement).toBe(row);
  });
});
