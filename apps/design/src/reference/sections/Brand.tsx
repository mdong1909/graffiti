import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { Stack } from "@mantine/core";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Graffiti's own mark. */
export function BrandSection() {
  return (
    <Stack gap={48}>
      <SectionHeader title="Brand" description="Graffiti’s own mark." entries={["GraffitiMark"]} />

      <Entry
        name="GraffitiMark"
        from="@graffiti/ui/GraffitiMark"
        purpose="Graffiti’s own mark, the spray bottle in plum. The header shows it beside the name."
        props={[
          ["size", "xs 20px, sm 28px, md 40px, or lg 56px"],
          ["label", "read out in its place, where its name isn’t beside it"],
        ]}
      >
        {(["xs", "sm", "md", "lg"] as const).map((size) => (
          <Variant key={size} label={size}>
            <GraffitiMark size={size} />
          </Variant>
        ))}
      </Entry>
    </Stack>
  );
}
