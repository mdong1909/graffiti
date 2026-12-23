import { DependencyMatrix } from "@graffiti/charts/dependency-matrix/DependencyMatrix.tsx";
import type {
  DependencyMatrixDatum,
  DsmItem,
} from "@graffiti/charts/dependency-matrix/DependencyMatrix.tsx";
import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { LARGE_COLLAPSED, LARGE_GRAPH, RELAY_GRAPH } from "./dependencyMatrixData.ts";
import type { MadeUpGraph } from "./dependencyMatrixData.ts";

/** A module's link on the made-up code host. */
function openModule(module: DsmItem) {
  return {
    group: "open" as const,
    label: `Open ${module.label} on the code host`,
    icon: ArrowSquareOutIcon,
    href: `https://code.example.com/relay/blob/main/src/${module.id}.ts`,
  };
}

/** A module's link from its name, and a cell's to the module that depends. */
function moduleLinks(datum: DependencyMatrixDatum) {
  if (datum.kind === "module") {
    return [openModule(datum.module)];
  }
  return datum.row.kind === "module" ? [openModule(datum.row)] : [];
}

/** A made-up repository's modules, with a link to each on the code host. */
function RepoMatrix({
  graph,
  title,
  collapsed,
  layers = false,
}: {
  graph: MadeUpGraph;
  title: string;
  collapsed?: ReadonlyArray<string>;
  layers?: boolean;
}): ReactElement {
  return (
    <DependencyMatrix
      card={{ title }}
      modules={graph.modules}
      dependencies={graph.dependencies}
      initialOrder={layers ? "layers" : "name"}
      initialCollapsed={collapsed}
      actions={moduleLinks}
    />
  );
}

/** The dependency structure matrix demo, on two made-up repositories. */
export function DependencyMatrixDemo() {
  return (
    <Entry
      name="DependencyMatrix"
      from="@graffiti/charts/dependency-matrix/DependencyMatrix.tsx"
      wide
      purpose="Shows how a codebase’s modules depend on each other: modules as rows and as columns in the same order, with a cell where a row’s module depends on a column’s, darker the more it does. Modules sit under their folders, which collapse to one row and column from their heading or the menu. Dependencies in a cycle are red. Ordered by layers from the menu, what everything depends on comes first, so a tidy codebase sits below the diagonal and anything above it points upward, outlined in amber. Hover a cell for its count and the other way round, click it for the module pairs it adds up, and use the arrow keys to move between cells."
      props={[
        ["modules", "Each module’s id, name, and the folder that groups it"],
        ["dependencies", "Which module depends on which, and how many times"],
        ["unit", "What a dependency counts; imports by default"],
        ["initialOrder", "By name or by layers; by name by default"],
        ["initialCollapsed", "Folders that start out as one row and column"],
        ["card, label", "A card with its title, or a name for a matrix drawn bare"],
        ["selected, initialSelected, onSelect", "The selected cell, by its id"],
        ["actions", "A module’s or a cell’s own actions, like opening it on the code host"],
      ]}
    >
      <Variant label="six folders, by name">
        <RepoMatrix graph={RELAY_GRAPH} title="How relay’s modules depend on each other" />
      </Variant>
      <Variant label="ordered by layers">
        <RepoMatrix graph={RELAY_GRAPH} title="relay’s modules by layer" layers />
      </Variant>
      <Variant label="ten folders, most collapsed">
        <RepoMatrix
          graph={LARGE_GRAPH}
          title="A larger codebase, by folder"
          collapsed={LARGE_COLLAPSED}
          layers
        />
      </Variant>
    </Entry>
  );
}
