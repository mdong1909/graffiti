// @vitest-environment happy-dom
import { TrashIcon } from "@phosphor-icons/react";
import { describe, expect, it } from "vite-plus/test";

import { Dialog } from "./Dialog.tsx";
import { render, screen } from "./testing-library.ts";

describe("Dialog", () => {
  it("is centered, so a confirmation on a phone sits in the middle of the screen", () => {
    render(
      <Dialog opened onClose={() => {}} icon={TrashIcon} title="Delete this post?" size="xs">
        It’s removed for everyone.
      </Dialog>,
    );
    const root = screen.getByRole("dialog").closest(".mantine-Modal-root");
    expect(root?.hasAttribute("data-centered")).toBe(true);
  });

  it("is named by its title", () => {
    render(
      <Dialog opened onClose={() => {}} icon={TrashIcon} title="Delete this post?" size="xs">
        It’s removed for everyone.
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Delete this post?" })).not.toBeNull();
  });

  it("posts its form, so what was typed never lands in the address", () => {
    render(
      <Dialog opened onClose={() => {}} icon={TrashIcon} title="Edit" onSubmit={() => {}}>
        <input aria-label="Password" name="password" />
      </Dialog>,
    );
    expect(screen.getByLabelText("Password").closest("form")?.method).toBe("post");
  });
});
