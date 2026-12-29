import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { useState } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { VendorContactsField } from "./VendorContactsField.tsx";

const contact = (id: string, changes: Partial<VendorContact>): VendorContact => ({
  id,
  name: "",
  role: "",
  email: "",
  phone: "",
  ...changes,
});

const CASEY = contact("casey", { name: "Casey Example", phone: "5550 0101" });
const ROBIN = contact("robin", { name: "Robin Example", email: "robin@example.com" });

type FieldProps = {
  initial: ReadonlyArray<VendorContact>;
  onChange: (contacts: ReadonlyArray<VendorContact>) => void;
  showsProblems: boolean;
};

const Field = ({ initial, onChange, showsProblems }: FieldProps) => {
  const [contacts, setContacts] = useState(initial);

  return (
    <VendorContactsField
      contacts={contacts}
      max={10}
      showsProblems={showsProblems}
      onChange={(next) => {
        setContacts(next);
        onChange(next);
      }}
    />
  );
};

const draw = (initial: ReadonlyArray<VendorContact>, showsProblems = false) => {
  const onChange = vi.fn<FieldProps["onChange"]>();

  renderInBrowser(<Field initial={initial} onChange={onChange} showsProblems={showsProblems} />);

  return onChange;
};

const button = (name: string) => page.getByRole("button", { name, exact: true });
const box = (name: string) => page.getByRole("textbox", { name, exact: true });

it("opens one contact at a time and shows what was changed once it's closed", async () => {
  draw([CASEY, ROBIN]);

  await button("Edit Casey Example").click();
  await button("Edit Robin Example").click();
  await expect.element(box("Contact 1 name")).not.toBeInTheDocument();
  await box("Contact 2 phone").fill("5550 0199");
  await button("Done").click();

  await expect.element(page.getByText("robin@example.com · 5550 0199")).toBeVisible();
  await expect.element(button("Edit Robin Example")).toHaveFocus();
});

it("keeps a contact that can't be saved open and says why", async () => {
  draw([CASEY, ROBIN]);

  await button("Edit Robin Example").click();
  await box("Contact 2 email").fill("robin");
  await button("Edit Casey Example").click();

  await expect.element(page.getByText("That isn’t an email address")).toBeVisible();
  await expect.element(box("Contact 1 name")).not.toBeInTheDocument();
});

it("opens every contact that can't be saved once saving was tried", async () => {
  draw([CASEY, contact("desk", { name: "Front desk", email: "desk" })], true);

  await expect.element(box("Contact 2 email")).toHaveValue("desk");
  await expect.element(page.getByText("That isn’t an email address")).toBeVisible();
});

it("drops a new contact that's left empty", async () => {
  const onChange = draw([CASEY]);

  await button("Add contact").click();
  await expect.element(box("Contact 2 name")).toHaveFocus();
  await button("Done").click();

  await expect.element(button("Edit Casey Example")).toBeVisible();
  expect(onChange.mock.lastCall).toEqual([[CASEY]]);
});

it("removes the open contact", async () => {
  const onChange = draw([CASEY, ROBIN]);

  await button("Edit Casey Example").click();
  await button("Remove").click();

  await expect.element(button("Edit Casey Example")).not.toBeInTheDocument();
  expect(onChange.mock.lastCall).toEqual([[ROBIN]]);
});
