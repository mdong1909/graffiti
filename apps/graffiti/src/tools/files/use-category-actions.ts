import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { CategoryDraft } from "@graffiti/ui/files/CategoryDialog";
import type { FileCategoryChanges } from "@graffiti/ui/files/FileCategoriesDialog";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import type { MergeTagsInput, RestoreAliasesInput } from "./schema";
import { CategoryView, FileView } from "./views";

/** What the categories' dialogs do. Each resolves to why it didn't work, or null once the page shows it. */
export const useCategoryActions = (onChanged: () => Promise<void>) => {
  const fate = useFateClient();

  const settle = async (write: Promise<unknown>) => {
    try {
      await write;
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
    }

    await onChanged();

    return null;
  };

  return {
    review: async (input: { id: string; token: string; approve: boolean }) =>
      await settle(
        unwrapMutation(fate.mutations.category.reviewRule({ input, view: CategoryView })),
      ),
    merge: async (input: MergeTagsInput) =>
      await settle(unwrapMutation(fate.mutations.category.merge({ input, view: CategoryView }))),
    restore: async (input: RestoreAliasesInput) =>
      await settle(
        unwrapMutation(fate.mutations.category.restoreAliases({ input, view: CategoryView })),
      ),
    create: async (input: CategoryDraft) =>
      await settle(unwrapMutation(fate.mutations.category.create({ input, view: CategoryView }))),
    update: async (id: string, draft: CategoryDraft) =>
      await settle(
        unwrapMutation(
          fate.mutations.category.update({
            input: {
              id,
              ...draft,
            },
            view: CategoryView,
          }),
        ),
      ),
    setOnFile: async (
      id: string,
      { add, remove, description, editToken, undoToken }: FileCategoryChanges,
    ) =>
      await settle(
        unwrapMutation(
          fate.mutations.file.setCategories({
            input: {
              id,
              description,
              editToken,
              undoToken,
              add: [...add],
              remove: [...remove],
            },
            view: FileView,
          }),
        ),
      ),
  };
};
