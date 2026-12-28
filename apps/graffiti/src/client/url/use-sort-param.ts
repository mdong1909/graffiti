import { usePickedParam } from "./use-picked-param";

const SORT_PARAM = "sort";

/** How a page's list is sorted, kept in the address unless it's `usual`, the order it opens in. */
export const useSortParam = <Order extends string>(
  orders: ReadonlyArray<{ value: Order }>,
  usual: Order,
) => {
  const [picked, pick] = usePickedParam(SORT_PARAM);
  const order = orders.find(({ value }) => value === picked[0])?.value ?? usual;

  return [order, (next: Order) => void pick(next === usual ? [] : [next])] as const;
};
