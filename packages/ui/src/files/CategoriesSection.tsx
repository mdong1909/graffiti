import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button } from "@mantine/core";
import { PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { CategoryDialog } from "./CategoryDialog.tsx";
import type { Category, CategoryDraft } from "./CategoryDialog.tsx";

type CategoriesSectionProps = {
  categories: ReadonlyArray<Category>;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onCreate: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onUpdate: (id: string, draft: CategoryDraft) => Promise<PendingActionOutcome>;
};

/** Every category there is, to add to or change, as a section of a settings page. Each saves on its own. */
export const CategoriesSection = ({ categories, onCreate, onUpdate }: CategoriesSectionProps) => {
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const onCloseEditor = () => setEditing(null);

  return (
    <>
      <Section
        id="categories"
        title="Categories"
        icon={TagIcon}
        description="Edit a category to set filing rules for this estate. Each file or issue can have several categories."
        action={
          <Button
            variant="default"
            size="xs"
            leftSection={<PlusIcon size={14} />}
            onClick={() => setEditing("new")}
          >
            New category
          </Button>
        }
      >
        {categories.length === 0 ? (
          <EmptyNote icon={TagIcon} bordered>
            No categories yet
          </EmptyNote>
        ) : (
          <RowList>
            {categories.map((category) => (
              <ListRow
                key={category.id}
                title={category.name}
                summary={[
                  category.description,
                  category.rulesEnabled === false
                    ? "Filing rules paused"
                    : category.filingRules?.length &&
                      category.filingRules.length +
                        " filing rule" +
                        (category.filingRules.length === 1 ? "" : "s"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                hint={category.description}
                end={
                  <Button
                    size="compact-sm"
                    variant="default"
                    aria-label={`Edit ${category.name}`}
                    onClick={() => setEditing(category)}
                  >
                    Edit
                  </Button>
                }
              />
            ))}
          </RowList>
        )}
      </Section>

      {editing === "new" && <CategoryDialog onSave={onCreate} onClose={onCloseEditor} />}
      {editing !== null && editing !== "new" && (
        <CategoryDialog
          category={editing}
          onSave={async (draft) => await onUpdate(editing.id, draft)}
          onClose={onCloseEditor}
        />
      )}
    </>
  );
};
