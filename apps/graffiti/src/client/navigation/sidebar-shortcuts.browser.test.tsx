import { Sidebar } from "@graffiti/shell/Sidebar.tsx";
import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { useShortcut } from "@graffiti/ui/shortcuts";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { PageWithoutServer } from "~/tools/esignature/testing/browser-page";
import feed from "~/tools/feed/tool";
import files from "~/tools/files/tool";

import { ToolLink } from "./tool-link";

it("shows each place's letter in the open sidebar once G is pressed, until the next key", async () => {
  await page.viewport(1200, 800);
  renderInBrowser(<Tools isExpanded />);

  const link = page.getByRole("link", { name: "Files", exact: true });

  await expect.element(link).toBeVisible();
  expect(link.element().textContent).toBe("Files");

  await userEvent.keyboard("g");
  await expect.poll(() => link.element().textContent).toBe("FilesF");
  await expect.element(link).toBeVisible();
  expect(page.getByRole("link", { name: "Home" }).element().textContent).toBe("HomeH");
  expect(page.getByRole("tooltip").elements()).toHaveLength(0);

  await userEvent.keyboard("x");
  await expect.poll(() => link.element().textContent).toBe("Files");
});

it("shows them beside the icons, with the names, while the sidebar is closed", async () => {
  await page.viewport(1200, 800);
  renderInBrowser(<Tools isExpanded={false} />);

  await userEvent.keyboard("g");
  await expect
    .poll(() =>
      page
        .getByRole("tooltip")
        .elements()
        .map((tip) => tip.textContent),
    )
    .toEqual(["HomeH", "FilesF"]);

  await userEvent.keyboard("f");
  await expect.poll(() => page.getByRole("tooltip").elements()).toHaveLength(0);
});

const TOOLS = [feed, files];

const Tools = ({ isExpanded }: { isExpanded: boolean }) => (
  <PageWithoutServer>
    {TOOLS.map((tool) => (
      <Bound key={tool.href} shortcut={tool.shortcut} />
    ))}

    <Sidebar expanded={isExpanded}>
      {TOOLS.map((tool) => (
        <ToolLink key={tool.href} tool={tool} isLocked={false} expanded={isExpanded} />
      ))}
    </Sidebar>
  </PageWithoutServer>
);

const Bound = ({ shortcut }: { shortcut: (typeof TOOLS)[number]["shortcut"] }) => {
  if (!shortcut) {
    throw new Error("The tool has no shortcut");
  }

  useShortcut(shortcut, () => {});

  return null;
};
