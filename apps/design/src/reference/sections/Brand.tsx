import { EstateBackdrop } from "@graffiti/ui/EstateBackdrop";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import { GraffitiLogo } from "@graffiti/ui/GraffitiLogo";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { Stack } from "@mantine/core";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Brand.module.css";

/** Graffiti's own mark. */
export function BrandSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Brand"
        description="Graffiti’s own mark and logo, and the wordmark on its home page."
        entries={["GraffitiMark", "GraffitiLogo", "EstateWordmark", "EstateBackdrop"]}
      />

      <Entry
        name="GraffitiMark"
        from="@graffiti/ui/GraffitiMark"
        purpose="Graffiti’s own mark, a spruce tree in a building’s archway. Its lines take the text’s color, so they turn white in dark. The header shows it beside the name."
        props={[
          ["size", "xs 20px, sm 28px, md 40px, or lg 56px"],
          ["label", "read out in its place, where its name isn’t beside it"],
          [
            "swayOnHover",
            "sways the tree once when a mouse comes over the mark or the link it’s in, as in the app’s header",
          ],
        ]}
      >
        {(["xs", "sm", "md", "lg"] as const).map((size) => (
          <Variant key={size} label={size}>
            <GraffitiMark size={size} />
          </Variant>
        ))}
        <Variant label="swayOnHover: point at it">
          <GraffitiMark size="lg" swayOnHover />
        </Variant>
      </Entry>

      <Entry
        name="GraffitiLogo"
        from="@graffiti/ui/GraffitiLogo"
        purpose="The name in Gravity’s wide capitals, then the mark. It’s for the app’s own header and pages that introduce it. Where there’s only room for one, use the mark."
        props={[
          ["className", "its height, from a CSS Module: the capitals are three fifths of it"],
        ]}
      >
        <Variant label="28px, as in the header">
          <GraffitiLogo className={classes.header} />
        </Variant>
        <Variant label="56px">
          <GraffitiLogo className={classes.large} />
        </Variant>
      </Entry>

      <Entry
        name="EstateWordmark"
        from="@graffiti/ui/EstateWordmark"
        purpose="The logo as the heading of the page that introduces the app, over a faint plan of the estate. Pressing its icon plants a tree on the plan. The page around it has to be positioned and isolated, and the plan covers all of it."
        props={[]}
      >
        <Variant label="Press the icon">
          <div className={classes.page}>
            <EstateWordmark />
          </div>
        </Variant>
      </Entry>

      <Entry
        name="EstateBackdrop"
        from="@graffiti/ui/EstateBackdrop"
        purpose="The faint plan of the estate on its own, behind a page such as the one a signer ends on. The page around it has to be positioned and isolated, and the plan covers all of it."
        props={[]}
      >
        <Variant label="Behind a page">
          <div className={classes.page}>
            <EstateBackdrop />
          </div>
        </Variant>
      </Entry>
    </Stack>
  );
}
