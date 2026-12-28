import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import {
  aliasesAfterRename,
  planTagMerge,
  tagVersion,
} from "@graffiti/shared/tags/administration.ts";
import { pickTagColor } from "@graffiti/shared/tags/colors.ts";
import { tagTerms } from "@graffiti/shared/tags/vocabulary.ts";
import { Button, Group, Select, Text, Stack, Checkbox } from "@mantine/core";
import { PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { CategoryDialog } from "./CategoryDialog.tsx";
import type { Category, CategoryDraft } from "./CategoryDialog.tsx";

type Restore = { id: string; expected: Array<string>; aliases: Array<string> };
type Merge = { from: string; to: string; sourceVersion: string; targetVersion: string };
type CategoriesSectionProps = {
  overview?:
    | {
        usage: ReadonlyArray<{ id: string; total: number }>;
        reviewed: number;
        compared: number;
        agreed: number;
      }
    | undefined;
  proposals?: ReadonlyArray<{
    categoryId: string;
    name: string;
    pattern: string;
    count: number;
    total: number;
    reviewers: number;
    files: ReadonlyArray<string>;
    token: string;
  }>;
  onReview?:
    | ((input: { id: string; token: string; approve: boolean }) => Promise<PendingActionOutcome>)
    | undefined;
  onMerge?: ((input: Merge) => Promise<PendingActionOutcome>) | undefined;
  onRestore?: (input: Restore) => Promise<PendingActionOutcome>;
  categories: ReadonlyArray<Category>;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onCreate: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onUpdate: (id: string, draft: CategoryDraft) => Promise<PendingActionOutcome>;
};

/** Every category there is, to add to or change, as a section of a settings page. Each saves on its own. */
export const CategoriesSection = ({
  categories,
  onCreate,
  onUpdate,
  overview,
  proposals = [],
  onReview,
  onMerge,
  onRestore,
}: CategoriesSectionProps) => {
  const review = usePendingAction(
    async (id: string, token: string, approve: boolean) => await onReview?.({ id, token, approve }),
  );
  const [merging, setMerging] = useState<Category | null>(null);
  const [undo, setUndo] = useState<Restore | null>(null);
  const restore = usePendingAction(async () => {
    if (undo && onRestore) {
      const error = await onRestore(undo);
      if (!error) {
        setUndo(null);
      }
      return error;
    }
  });
  const usage = new Map(overview?.usage.map(({ id, total }) => [id, total]));
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const onCloseEditor = () => setEditing(null);

  return (
    <>
      <Section
        id="categories"
        title="Tags"
        icon={TagIcon}
        description="Tags work across files, issues, equipment, vendors, tenders and the map. Counts include inherited tags."
        action={
          <Button
            variant="default"
            size="xs"
            leftSection={<PlusIcon size={14} />}
            onClick={() => setEditing("new")}
          >
            New tag
          </Button>
        }
      >
        {onReview && proposals.length > 0 && (
          <Stack gap="md">
            <Text fw={500}>Suggested filing rules</Text>
            {proposals.map((item) => (
              <Stack key={item.token} gap={4}>
                <Text size="sm" fw={500}>
                  Apply {item.name} to similar uploads
                </Text>
                <Text size="sm">{item.pattern}</Text>
                <Text size="xs" c="dimmed">
                  {item.count} of {item.total} similar files · {item.reviewers} reviewers
                </Text>
                <Text size="xs">Examples · {item.files.join(", ")}</Text>
                <Group>
                  <Button
                    size="xs"
                    disabled={review.pending}
                    onClick={() => review.run(item.categoryId, item.token, true)}
                  >
                    Approve rule
                  </Button>
                  <Button
                    variant="default"
                    size="xs"
                    disabled={review.pending}
                    onClick={() => review.run(item.categoryId, item.token, false)}
                  >
                    Dismiss
                  </Button>
                </Group>
              </Stack>
            ))}
            {review.error && (
              <Text role="alert" size="sm" c="red">
                {review.error}
              </Text>
            )}
          </Stack>
        )}
        {undo && onRestore && (
          <Group gap="xs">
            <Text size="sm">Search aliases changed.</Text>
            <Button
              variant="subtle"
              size="compact-sm"
              loading={restore.pending}
              onClick={() => restore.run()}
            >
              Undo alias change
            </Button>
            {restore.error && (
              <Text size="sm" c="red">
                {restore.error}
              </Text>
            )}
          </Group>
        )}
        {categories.length === 0 ? (
          <EmptyNote icon={TagIcon} bordered>
            No tags yet
          </EmptyNote>
        ) : (
          <RowList>
            {categories.map((category) => (
              <ListRow
                key={category.id}
                mark={<Mark color={category.color ?? "gray"} icon={TagIcon} />}
                title={category.name}
                summary={[
                  usage.has(category.id) && usageLabel(usage.get(category.id) ?? 0),
                  category.aliases?.length && category.aliases.join(", "),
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
                  <Group gap={4} wrap="nowrap">
                    {onMerge && categories.length > 1 && (
                      <Button
                        size="compact-sm"
                        variant="subtle"
                        color="gray"
                        aria-label={`Merge ${category.name}`}
                        onClick={() => setMerging(category)}
                      >
                        Merge
                      </Button>
                    )}
                    <Button
                      size="compact-sm"
                      variant="default"
                      aria-label={`Edit ${category.name}`}
                      onClick={() => setEditing(category)}
                    >
                      Edit
                    </Button>
                  </Group>
                }
              />
            ))}
          </RowList>
        )}
        {overview && (
          <Text size="sm" c="dimmed" mt="sm">
            {overview.compared > 0
              ? `Of ${overview.reviewed} recent confirmed decisions, ${overview.compared} had comparable examples on other files. The closest examples agreed with ${overview.agreed}. This compares human decisions only.`
              : "Confirm examples on different files to compare similar tagging decisions."}
          </Text>
        )}
      </Section>
      {merging && onMerge && (
        <MergeDialog
          source={merging}
          categories={categories}
          usage={usage}
          onMerge={onMerge}
          onClose={() => setMerging(null)}
          onMerged={() => setUndo(null)}
        />
      )}

      {editing === "new" && (
        <CategoryDialog
          canManageRules={Boolean(onMerge)}
          newColor={pickTagColor(categories.flatMap(({ color }) => color ?? []))}
          onSave={onCreate}
          onClose={onCloseEditor}
        />
      )}
      {editing !== null && editing !== "new" && (
        <CategoryDialog
          canManageRules={Boolean(onMerge)}
          category={editing}
          onSave={async (draft) => {
            const result = await onUpdate(editing.id, draft);
            if (
              !result &&
              JSON.stringify(editing.aliases ?? []) !== JSON.stringify(draft.aliases ?? [])
            ) {
              restore.clearError();
              setUndo({
                id: editing.id,
                expected: aliasesAfterRename(editing.name, {
                  name: draft.name,
                  aliases: draft.aliases ?? [],
                }),
                aliases: aliasesAfterRename(editing.name, {
                  name: draft.name,
                  aliases: editing.aliases ?? [],
                }),
              });
            }
            return result;
          }}
          onClose={onCloseEditor}
        />
      )}
    </>
  );
};

const usageLabel = (count: number) => count + (count === 1 ? " record" : " records");

const MergeDialog = ({
  source,
  categories,
  usage,
  onClose,
  onMerged,
  onMerge,
}: {
  source: Category;
  categories: ReadonlyArray<Category>;
  usage: ReadonlyMap<string, number>;
  onClose: () => void;
  onMerged: () => void;
  onMerge: NonNullable<CategoriesSectionProps["onMerge"]>;
}) => {
  const [id, setId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const target = categories.find((tag) => tag.id === id);
  const plan = target && planTagMerge(source, target, categories);
  const save = usePendingAction(async () => {
    if (!target || !confirmed || plan?.error) {
      return;
    }
    const error = await onMerge({
      from: source.id,
      to: target.id,
      sourceVersion: tagVersion(source),
      targetVersion: tagVersion(target),
    });
    if (!error) {
      onMerged();
      onClose();
    }
    return error;
  });
  return (
    <Dialog
      opened
      title={`Merge ${source.name}`}
      icon={TagIcon}
      onClose={onClose}
      error={save.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button
            color="red"
            disabled={!confirmed || !target || !!plan?.error}
            loading={save.pending}
            onClick={() => save.run()}
          >
            Merge tags
          </Button>
        </>
      }
    >
      <Stack>
        <Select
          label="Tag to keep"
          placeholder="Choose a tag"
          value={id}
          data={categories.flatMap((tag) =>
            tag.id === source.id ? [] : [{ value: tag.id, label: tag.name }],
          )}
          onChange={(value) => {
            setId(value);
            setConfirmed(false);
            save.clearError();
          }}
          comboboxProps={{ withinPortal: false }}
        />
        {target && plan && (
          <>
            <Text size="sm">
              {source.name} ({usageLabel(usage.get(source.id) ?? 0)}) will merge into {target.name}{" "}
              ({usageLabel(usage.get(target.id) ?? 0)}). Shared records count once. Map and tender
              tags follow the updated vocabulary.
            </Text>
            <Text size="sm">
              Keep the description from {target.name} and {plan.filingRules.length} combined filing
              rules. A manual decision wins over an automatic one, except that removing{" "}
              {source.name} never removes {target.name}. If both are manual, keep the decision for{" "}
              {target.name}.
            </Text>
            <Text size="sm">
              Search aliases after merging include{" "}
              {tagTerms({ name: target.name, aliases: plan.aliases }).slice(1).join(", ")}.
            </Text>
            {plan.error ? (
              <Text c="red" size="sm">
                {plan.error}
              </Text>
            ) : (
              <Checkbox
                label="I understand this merge is permanent"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.currentTarget.checked)}
              />
            )}
          </>
        )}
      </Stack>
    </Dialog>
  );
};
