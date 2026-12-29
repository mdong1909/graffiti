import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { VendorActionRows } from "./VendorActionRows.tsx";

type Drawn = Pick<Vendor, "name" | "contacts" | "access" | "archivedOn" | "canDelete">;

const draw = (vendor: Partial<Drawn> = {}, hasChanges = false) => {
  const succeed = async () => await Promise.resolve(undefined);
  const access = {
    people: [{ id: "member_1", name: "Casey Example", email: "casey@example.com" }],
    invites: [{ id: "invite_1", email: "robin@example.com", isExpired: false }],
    pastIssues: [],
  };
  const actions = {
    onInvite: vi.fn(succeed),
    onEndAccess: vi.fn(succeed),
    onDelete: vi.fn(succeed),
    onSaveVendor: vi.fn(),
  };

  renderInBrowser(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        actions.onSaveVendor();
      }}
    >
      <VendorActionRows
        vendor={{
          name: "Example Painters",
          contacts: [],
          access,
          archivedOn: null,
          canDelete: false,
          ...vendor,
        }}
        hasChanges={hasChanges}
        onInvite={actions.onInvite}
        onEndAccess={actions.onEndAccess}
        projects={{
          onCount: 2,
          choices: [],
          canAdd: vendor.access === undefined,
          maxName: 100,
          onAdd: succeed,
          onCreate: succeed,
        }}
        merge={{ hasOthers: true, onOpen: () => undefined }}
        onPutBack={succeed}
        onDelete={actions.onDelete}
      />
    </form>,
  );

  return actions;
};

const button = (name: string) => page.getByRole("button", { name, exact: true });
const dialog = page.getByRole("dialog");

it("invites someone without saving the vendor's own form", async () => {
  const { onInvite, onSaveVendor } = draw();

  await button("Invite…").click();
  await dialog.getByRole("textbox", { name: "Email" }).fill("sam@example.com");
  await dialog.getByRole("button", { name: "Invite", exact: true }).click();

  await expect.poll(() => onInvite.mock.calls).toEqual([[["sam@example.com"]]]);
  await expect.element(dialog).not.toBeInTheDocument();
  expect(onSaveVendor).not.toHaveBeenCalled();
});

it("says what ending access does, and asks before it does it", async () => {
  const { onEndAccess } = draw();

  await expect
    .element(page.getByText("Signs out 1 person, stops 1 invite, and takes it off 2 projects."))
    .toBeVisible();
  await button("End access…").click();
  expect(onEndAccess).not.toHaveBeenCalled();
  await dialog.getByRole("button", { name: "End access", exact: true }).click();

  await expect.poll(() => onEndAccess.mock.calls.length).toBe(1);
});

it("keeps what can't be done yet, off and with the reason", async () => {
  draw({ access: { people: [], invites: [], pastIssues: [] } }, true);

  await expect.element(button("Add…")).toBeDisabled();
  await expect.element(page.getByText("Someone from it has to be invited first.")).toBeVisible();
  await expect.element(button("Merge…")).toBeDisabled();
  await expect.element(page.getByText("Save your changes before merging.")).toBeVisible();
  await expect.element(button("End access…")).toBeDisabled();
  await expect.element(button("Delete…")).toBeDisabled();
});

it("leaves out inviting and ending access for someone who doesn't manage people", async () => {
  draw({ access: null, canDelete: true });

  await expect.element(button("Delete…")).toBeEnabled();
  await expect.element(button("Invite…")).not.toBeInTheDocument();
  await expect.element(button("End access…")).not.toBeInTheDocument();
});
