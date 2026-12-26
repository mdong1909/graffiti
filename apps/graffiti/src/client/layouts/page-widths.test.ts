import { readdirSync, readFileSync } from "node:fs";

import { expect, it } from "vite-plus/test";

const APP = new URL("../../../", import.meta.url);

/** A page layout, then the first thing in it when that has a width in px, which resizes the whole page. */
const OWN_WIDTH =
  /<(?:TilesPage|ToolHomePage|DetailPage|EntityPage|SettingsFrame)\b(?:=>|[^>])*(?<!\/)>\s*<\w+(?:=>|[^>])*?(?:\s(?:maw|w)=\{?"?\d+(?![\d%])|\b(?:maxWidth|width): "?\d+(?![\d%]))/;

/** Only the layouts draw one, so the width of every page is theirs. */
const OWN_CONTAINER = /<Container\b/;

/** A vendor's page, which is outside the app's shell. */
const OUTSIDE_SHELL = new Set(["src/tools/tenders/bid-page.tsx"]);

it("finds a page that sizes what its layout holds, and leaves a part's own width alone", () => {
  expect(`<TilesPage>\n  <Stack maw={720}>{rows}</Stack></TilesPage>`).toMatch(OWN_WIDTH);
  expect(`<ToolHomePage tool={{ name: () => "Map" }}><div style={{ maxWidth: 720 }} />`).toMatch(
    OWN_WIDTH,
  );
  expect(`<TilesPage><Box w="100%"><Text maw={300} /></Box></TilesPage>`).not.toMatch(OWN_WIDTH);
});

it("leaves every page's width to its layout", () => {
  const files = ["src", "pages"]
    .flatMap((folder) =>
      readdirSync(new URL(folder, APP), { encoding: "utf8", recursive: true }).map(
        (file) => `${folder}/${file}`,
      ),
    )
    .filter((file) => file.endsWith(".tsx") && !OUTSIDE_SHELL.has(file));
  const own = files.filter((file) => {
    const source = readFileSync(new URL(file, APP), "utf8");

    return OWN_WIDTH.test(source) || OWN_CONTAINER.test(source);
  });

  expect(files.length).toBeGreaterThan(100);
  expect(own).toEqual([]);
});
