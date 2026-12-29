import type { VendorAccess } from "@graffiti/shared/vendors/vendor.ts";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { VendorPeople } from "./VendorPeople.tsx";

const contact = (name: string, email: string) => ({ id: name, name, role: "", email, phone: "" });

const draw = (access: Partial<VendorAccess> = {}) => {
  const succeed = async () => await Promise.resolve(undefined);
  const actions = {
    onInvite: vi.fn(succeed),
    onResend: vi.fn(async () => await Promise.resolve("The email couldn’t be sent.")),
    onWithdraw: vi.fn(succeed),
    onEndPerson: vi.fn(succeed),
    onShareAgain: vi.fn(succeed),
  };

  renderInBrowser(
    <VendorPeople
      vendorName="Example Consultants"
      contacts={[
        contact("Casey Example", "Casey@example.com"),
        contact("Robin Example", "robin@example.com"),
        contact("Front desk", ""),
      ]}
      access={{ people: [], invites: [], pastIssues: [], ...access }}
      canInvite
      projects={[]}
      projectChoices={[{ id: "paint", name: "Repainting", isClosed: false, issueCount: 3 }]}
      {...actions}
    />,
  );

  return actions;
};

const button = (name: string) => page.getByRole("button", { name, exact: true });
const dialog = page.getByRole("dialog");
const CASEY = { id: "member_1", name: "Casey Example", email: "casey@example.com" };

it("invites the contacts who have no access yet and a typed address, onto the picked projects", async () => {
  const { onInvite } = draw({ people: [CASEY] });

  await button("Invite…").click();
  await expect.poll(() => dialog.getByRole("checkbox").elements().length).toBe(2);
  await dialog.getByRole("checkbox", { name: "Robin Example" }).click();
  await dialog.getByRole("textbox", { name: "Someone else’s email" }).fill("sam@example.com");
  await dialog.getByRole("checkbox", { name: "Repainting" }).click();
  await expect.element(dialog.getByText(/will see all 3 issues there/)).toBeVisible();
  await dialog.getByRole("button", { name: "Invite", exact: true }).click();

  await expect
    .poll(() => onInvite.mock.calls)
    .toEqual([[["robin@example.com", "sam@example.com"], ["paint"]]]);
  await expect.element(dialog).not.toBeInTheDocument();
});

it("asks before it ends someone's access", async () => {
  const { onEndPerson } = draw({ people: [CASEY] });

  await button("More for Casey Example").click();
  await page.getByRole("menuitem", { name: "End access…" }).click();
  expect(onEndPerson).not.toHaveBeenCalled();
  await dialog.getByRole("button", { name: "End access", exact: true }).click();

  await expect.poll(() => onEndPerson.mock.calls).toEqual([["member_1"]]);
});

it("says why an invite couldn't be sent again", async () => {
  draw({ invites: [{ id: "invite_1", email: "sam@example.com", isExpired: true }] });

  await expect.element(page.getByText("Invite expired")).toBeVisible();
  await page.getByRole("button", { name: /sam@example.com/ }).click();
  await page.getByRole("menuitem", { name: "Send again" }).click();
  await expect.element(page.getByText("The email couldn’t be sent.")).toBeVisible();
});

it("picks none of the issues they saw before, and says what was written since", async () => {
  const { onShareAgain } = draw({
    people: [CASEY],
    pastIssues: [
      { id: "tiles", number: 42, title: "Loose tiles", newCommentCount: 2 },
      { id: "updates", number: 31, title: "Weekly updates", newCommentCount: 0 },
    ],
  });

  await button("Share again…").click();
  await expect.element(dialog.getByText("2 comments since")).toBeVisible();
  await expect.element(dialog.getByRole("button", { name: "Share", exact: true })).toBeDisabled();
  await dialog.getByRole("checkbox", { name: "#42 Loose tiles" }).click();
  await dialog.getByRole("button", { name: "Share", exact: true }).click();

  await expect.poll(() => onShareAgain.mock.calls).toEqual([[["tiles"]]]);
});
