import { ControlLabel } from "@graffiti/ui/ControlLabel";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { NumberedSteps } from "@graffiti/ui/NumberedSteps";
import { SimpleGrid, Stack, Text } from "@mantine/core";
import { PushPinIcon, SlidersHorizontalIcon } from "@phosphor-icons/react";

import { MiniBrowser } from "../../app/tools/help/drawings/MiniBrowser.tsx";
import { MiniHomepage } from "../../app/tools/help/drawings/MiniHomepage.tsx";
import { MiniSearch } from "../../app/tools/help/drawings/MiniSearch.tsx";
import { MiniSidebar } from "../../app/tools/help/drawings/MiniSidebar.tsx";
import { ServiceMarks } from "../../app/tools/help/drawings/ServiceMarks.tsx";
import { HelpFigure } from "../../app/tools/help/parts/HelpFigure.tsx";
import { HelpKeyCard } from "../../app/tools/help/parts/HelpKeyCard.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const SOME_CONNECTED: ReadonlySet<string> = new Set(["backstage", "people", "confluence"]);

export function Guides() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Guides"
        description="How a page tells someone what to do: a drawing of the UI it’s about, then numbered steps that name keys and controls the way they read on screen. Help topics are built from these."
      />

      <Entry
        name="NumberedSteps"
        from="@graffiti/ui/NumberedSteps"
        purpose="Steps to follow in order, each led by its number in a round tint of the guide’s color. Name keys with KeyCaps and controls with ControlLabel inside a step."
        props={[
          ["steps", "one sentence or two per step"],
          ["color", "the guide’s tool color, spruce by default"],
        ]}
        insteadOf="a paragraph of instructions, or a Markdown list with plain numbers"
      >
        <Variant label="with keys and controls">
          <NumberedSteps
            color="orange"
            steps={[
              <>
                Hover over a tool in the sidebar and click{" "}
                <ControlLabel icon={<PushPinIcon size={12} />}>Pin</ControlLabel>.
              </>,
              <>
                Click{" "}
                <ControlLabel icon={<SlidersHorizontalIcon size={12} />}>Customize</ControlLabel> at
                the foot of the sidebar and drag pins into order.
              </>,
              <>
                Press <KeyCaps keys={["mod", "K"]} /> to search for a tool you haven’t pinned.
              </>,
            ]}
          />
        </Variant>
      </Entry>

      <Entry
        name="ControlLabel"
        from="@graffiti/ui/ControlLabel"
        purpose="A button, menu item, or setting named in a sentence, drawn small with its icon so it matches what’s on screen. Write the label exactly as the control says it."
        props={[
          ["icon", "the control’s own 12px icon"],
          ["children", "its label"],
        ]}
        insteadOf="bold or quoted control names"
      >
        <Variant label="in a sentence">
          <Text size="sm">
            Click <ControlLabel icon={<PushPinIcon size={12} />}>Pin</ControlLabel> to keep it in
            the sidebar.
          </Text>
        </Variant>
        <Variant label="without an icon">
          <Text size="sm">
            Choose <ControlLabel>Rows</ControlLabel> from the panel’s menu.
          </Text>
        </Variant>
      </Entry>

      <Entry
        name="HelpKeyCard"
        from="apps/design/src/app/tools/help/parts/HelpKeyCard.tsx"
        purpose="A key and what it does, as a card, in a row of them: the keys to learn first, drawn large in where they work’s color, or a picker’s triggers."
        props={[
          ["keys", "keys pressed together, as KeyCaps takes them"],
          ["label", "what pressing them does"],
          ["color", "where the key works, for its words"],
          ["large", "the few to learn first"],
        ]}
        insteadOf="a bordered box drawn by hand around KeyCaps"
      >
        <Variant label="the keys to learn first">
          <SimpleGrid cols={3} spacing="sm" w={420}>
            <HelpKeyCard keys={["mod", "K"]} label="Search" color="violet" large />
            <HelpKeyCard keys={["?"]} label="Help" color="orange" large />
            <HelpKeyCard keys={["B"]} label="Bookmark or pin" color="plum" large />
          </SimpleGrid>
        </Variant>
        <Variant label="a picker’s triggers">
          <SimpleGrid cols={3} spacing="xs" w={360}>
            <HelpKeyCard keys={["@"]} label="Reference anything" />
            <HelpKeyCard keys={["~"]} label="Mention someone" />
            <HelpKeyCard keys={["/"]} label="Add a block" />
          </SimpleGrid>
        </Variant>
      </Entry>

      <Entry
        name="HelpFigure"
        from="apps/design/src/app/tools/help/parts/HelpFigure.tsx"
        purpose="The drawing at the top of a Help topic: the UI it’s about, drawn small from the real tools, pins, and services in apps/design/src/app/tools/help/drawings/. Pictures sit side by side and wrap; stack puts them one above the other in the Help panel."
        props={[
          ["stack", "one above the other, for the 400px panel"],
          [
            "children",
            "drawings: MiniSidebar, MiniHomepage, MiniSearch, MiniBrowser, ServiceMarks",
          ],
        ]}
        insteadOf="screenshots, which go stale and can show real people"
      >
        <Variant label="sidebar and homepage">
          <HelpFigure>
            <MiniSidebar />
            <MiniHomepage />
          </HelpFigure>
        </Variant>
        <Variant label="search">
          <HelpFigure>
            <MiniSearch />
          </HelpFigure>
        </Variant>
        <Variant label="new tab page">
          <HelpFigure>
            <MiniBrowser address="graffiti.apps.example.com/new-tab" />
          </HelpFigure>
        </Variant>
        <Variant label="services, three connected">
          <HelpFigure>
            <ServiceMarks connected={SOME_CONNECTED} />
          </HelpFigure>
        </Variant>
      </Entry>
    </Stack>
  );
}
