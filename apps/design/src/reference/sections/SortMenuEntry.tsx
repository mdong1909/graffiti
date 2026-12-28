import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { SortMenu } from "@graffiti/ui/SortMenu";
import { useState } from "react";

import { Entry } from "../Reference.tsx";

const ORDERS = [
  { value: "newest", label: "Newest first" },
  { value: "name", label: "By name" },
];

/** How a list is sorted, in its heading. */
export function SortMenuEntry() {
  const [order, setOrder] = useState("newest");
  const titles = ["Release notes", "Design review", "Capacity plan"];
  return (
    <Entry
      name="SortMenu"
      from="@graffiti/ui/SortMenu"
      purpose="How a list is sorted, at the end of its heading or the start of the row over a page of tiles: what it’s sorted by now, and a menu of the rest. It hides nothing, so it has no chip and Clear leaves it. A table sorts by its column headings."
      props={[
        ["value, options", "what it’s sorted by, and every way it can be"],
        ["onChange", "sorts it another way"],
        ["align", "“start” for one at the start of its row, which its menu lines up with"],
      ]}
      insteadOf="a choice in the filter panel, which would read as hiding something"
      wide
    >
      <Section
        title="Documents"
        action={<SortMenu value={order} options={ORDERS} onChange={setOrder} />}
      >
        <RowList bordered>
          {(order === "name" ? titles.toSorted() : titles).map((title) => (
            <ListRow key={title} title={title} />
          ))}
        </RowList>
      </Section>
    </Entry>
  );
}
