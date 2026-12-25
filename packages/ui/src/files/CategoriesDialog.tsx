import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button } from "@mantine/core";
import { PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { RowList } from "../RowList.tsx";
import { CategoryDialog } from "./CategoryDialog.tsx";
import type { Category, CategoryDraft } from "./CategoryDialog.tsx";

type CategoriesDialogProps = {
  categories: ReadonlyArray<Category>;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onCreate: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onUpdate: (id: string, draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Every category there is, to add to or change. */
export const CategoriesDialog = ({
  categories,
  onCreate,
  onUpdate,
  onClose,
}: CategoriesDialogProps) => {
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const onCloseEditor = () => setEditing(null);

  return (
    <>
      <Dialog
        opened
        onClose={onClose}
        icon={TagIcon}
        title="Categories"
        description="What files can be about. A file can have several."
        footer={
          <Button leftSection={<PlusIcon size={16} />} onClick={() => setEditing("new")}>
            New category
          </Button>
        }
      >
        {categories.length === 0 ? (
          <EmptyNote icon={TagIcon}>No categories yet</EmptyNote>
        ) : (
          <RowList>
            {categories.map((category) => (
              <ListRow
                key={category.id}
                title={category.name}
                summary={category.description}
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
      </Dialog>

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
