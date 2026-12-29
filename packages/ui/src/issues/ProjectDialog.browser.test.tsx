import { act, useState } from "react";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { ProjectDialog } from "./ProjectDialog.tsx";

const PAINTERS = { id: "paint", name: "Example Painters" };
const LIFTS = { id: "lift", name: "Example Lifts" };

it("saves only what was ticked here, when someone else changes the vendors meanwhile", async () => {
  const saved: Array<unknown> = [];
  let refresh = () => {};

  const Page = () => {
    const [vendors, setVendors] = useState([PAINTERS]);

    refresh = () => setVendors([LIFTS]);

    return (
      <ProjectDialog
        project={{ name: "Repainting", isClosed: false, vendors, issueCount: 2 }}
        vendors={[LIFTS, PAINTERS]}
        maxName={100}
        onSave={async (changes) => {
          saved.push(changes);

          return await Promise.resolve(null);
        }}
        onClose={() => {}}
      />
    );
  };

  renderInBrowser(<Page />);
  await expect.element(page.getByRole("checkbox", { name: PAINTERS.name })).toBeChecked();
  await act(async () => {
    refresh();
    await Promise.resolve();
  });
  await page.getByRole("textbox", { name: "Name" }).fill("Painting");
  await page.getByRole("button", { name: "Save" }).click();

  expect(saved).toEqual([
    { name: "Painting", isClosed: false, addVendorIds: [], removeVendorIds: [] },
  ]);
});
