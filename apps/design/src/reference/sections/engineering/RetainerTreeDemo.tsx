import { RetainerTree } from "@graffiti/charts/retainer-tree/RetainerTree.tsx";
import { BrowserIcon, CodeIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { API_HEAP, DETACHED_IMAGE, TAB_HEAP } from "./retainerData.ts";

/** The retainer tree on two made-up heap snapshots: a server's cache, and a tab's leaked dialog. */
export function RetainerTreeDemo() {
  return (
    <Entry
      name="RetainerTree"
      from="@graffiti/charts/retainer-tree/RetainerTree.tsx"
      wide
      purpose="What keeps a heap’s objects alive. Each object sits under the one holding it, from the GC roots down, siblings sorted by what freeing them would free. Every row has two bars on one scale for the whole heap: the object’s own size, and what it retains. It opens down the heaviest path. Hover or select an object to light its path up to its GC root, which reads under the tree as code would reach it."
      props={[
        [
          "roots",
          "the GC roots, each holding the objects it keeps alive, with shallow and retained bytes",
        ],
        ["card, label", "a card with its title, or a name for a tree drawn bare"],
        ["initialSelected", "an object selected from the start, its path open"],
        ["selected, onSelect", "the selected object, when the page keeps it, its path opened"],
        ["actions", "an object’s own links in its menu, like its allocation stack"],
        ["maxHeight", "the tallest the tree grows before its rows scroll"],
      ]}
    >
      <Variant label="a server whose session cache never evicts, opened down the heaviest path">
        <RetainerTree
          card={{ title: "notes-api, heap snapshot", icon: CodeIcon }}
          roots={API_HEAP}
        />
      </Variant>
      <Variant label="a browser tab keeping a closed dialog alive, its decoded image selected">
        <RetainerTree
          card={{ title: "Notes tab, heap snapshot", icon: BrowserIcon, color: "violet" }}
          roots={TAB_HEAP}
          initialSelected={DETACHED_IMAGE}
          maxHeight={360}
        />
      </Variant>
    </Entry>
  );
}
