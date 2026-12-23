import { PageColumn } from "../../../src/components/page-column";
import { SketchList } from "../../../src/components/sketch-list";
import { findTool } from "../../../src/tools";
import type { Props } from "./index.server";

export default function ToolPage({ slug }: Props) {
  const tool = findTool(slug);

  if (!tool) {
    return null;
  }

  return (
    <PageColumn title={tool.name} description={tool.description}>
      <SketchList tool={tool} />
    </PageColumn>
  );
}
