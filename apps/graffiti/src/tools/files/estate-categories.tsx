import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { useCategoryActions } from "./use-category-actions";
import { CategoriesPageView, categoriesRequest, CategoryListView, CategoryView } from "./views";

/** The estate's categories, in its settings. Only for someone who may change them. */
export const EstateCategories = ({ mode }: { mode: FatePageMode }) => {
  const { files } = usePageRequest(categoriesRequest(), { mode });
  const refetch = useRefetch(categoriesRequest());
  const page = useView(CategoriesPageView, files);
  const [items = []] = useListView(CategoryListView, page?.categories);
  const categories = useViews(
    CategoryView,
    items.map(({ node }) => node),
  );

  const { create, update } = useCategoryActions(async () => {
    await refetch();
  });

  return <CategoriesSection categories={categories} onCreate={create} onUpdate={update} />;
};
