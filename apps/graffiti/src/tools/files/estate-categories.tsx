import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { useCategoryActions } from "./use-category-actions";
import {
  TagOverviewView,
  CategoriesPageView,
  tagSettingsRequest,
  CategoryListView,
  CategoryView,
} from "./views";

/** The estate's categories, in its settings. Only for someone who may change them. */
export const EstateCategories = ({ mode }: { mode: FatePageMode }) => {
  const { files, tagOverview } = usePageRequest(tagSettingsRequest(), { mode });
  const refetch = useRefetch(tagSettingsRequest());
  const overview = useView(TagOverviewView, tagOverview);
  const page = useView(CategoriesPageView, files);
  const [items = []] = useListView(CategoryListView, page?.categories);
  const categories = useViews(
    CategoryView,
    items.map(({ node }) => node),
  );

  const { create, update, merge, restore, review } = useCategoryActions(async () => {
    await refetch();
  });

  return (
    <CategoriesSection
      overview={overview ?? undefined}
      proposals={overview?.proposals ?? []}
      onReview={overview?.canMerge ? review : undefined}
      onMerge={overview?.canMerge ? merge : undefined}
      onRestore={restore}
      categories={categories}
      onCreate={create}
      onUpdate={update}
    />
  );
};
