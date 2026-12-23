import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { Link } from "@void/react";

import { getToolSketches } from "../sketches";
import { SKETCH_STATUSES } from "../sketches/sketch";
import type { Tool } from "../tools";

/** A tool's sketches, each opening its page. */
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
      {sketches.map(({ name, href, sketch }) => {
        const status = SKETCH_STATUSES[sketch.status];

        return (
          <ListRow
            key={name}
            href={href}
            component={Link}
            mark={<Mark icon={tool.icon} color={tool.color} />}
            title={sketch.title}
            summary={sketch.summary}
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
