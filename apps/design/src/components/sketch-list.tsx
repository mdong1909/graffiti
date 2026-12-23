import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { Link } from "@void/react";

import { getToolSketches } from "../sketches";
import { groupSketches, SKETCH_STATUSES } from "../sketches/sketch";
import type { Tool } from "../tools";

/** A tool's sketches, each opening its page. Alternatives share a row, which opens the first. */
export const SketchList = ({ tool }: { tool: Tool }) => {
  const sketches = getToolSketches(tool.slug);

  if (sketches.length === 0) {
    return (
      <EmptyNote icon={tool.icon} bordered>
        No sketches of {tool.name} yet
      </EmptyNote>
    );
  }

  return (
    <RowList bordered>
      {groupSketches(sketches).map(({ title, sketches: alternatives }) => {
        const first = alternatives[0];

        if (!first) {
          return null;
        }

        const { name, href, sketch } = first;
        // Where the question stands: the picked one, else an idea rather than the app's own version.
        const { status: standing } = (
          alternatives.find((each) => each.sketch.status === "approved") ??
          alternatives.find((each) => each.sketch.status !== "mirror") ??
          first
        ).sketch;
        const status = SKETCH_STATUSES[standing];

        return (
          <ListRow
            key={name}
            href={href}
            component={Link}
            mark={<Mark icon={tool.icon} color={tool.color} />}
            title={title}
            summary={
              alternatives.length > 1
                ? `${alternatives.length} to compare: ${alternatives.map((each) => each.sketch.title).join(", ")}`
                : sketch.summary
            }
            status={
              <Badge tone={status.tone} size="xs">
                {status.label}
              </Badge>
            }
          />
        );
      })}
    </RowList>
  );
};
