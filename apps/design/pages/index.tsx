import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";

import { PageColumn } from "../src/components/page-column";
import { SketchList } from "../src/components/sketch-list";
import { getToolSketches } from "../src/sketches";
import { TOOLS } from "../src/tools";

export default function SketchesPage() {
  return (
    <PageColumn
      title="Sketches"
      description="Designs to try before they’re built, drawn with Graffiti’s own components and made-up data."
    >
      <Sections>
        {TOOLS.filter((tool) => getToolSketches(tool.slug).length > 0).map((tool) => (
          <Section key={tool.slug} title={tool.name}>
            <SketchList tool={tool} />
          </Section>
        ))}
      </Sections>
    </PageColumn>
  );
}
