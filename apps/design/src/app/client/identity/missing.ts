import { toEntityId } from "react-fate";

type RecordRef = { readonly __typename: string; readonly id: string | number };

/** What `isMissing` reads of a fate client. */
type RecordReader<V, R> = {
  peekView: (view: V, ref: R) => object | undefined;
  persistence?: { getSnapshot: () => { status: string } } | undefined;
  store: { read: (id: ReturnType<typeof toEntityId>) => object | undefined };
};

/**
 * Whether a person or team requested by id came back without a record. fate gives back a ref for
 * a root requested by id even when People or Backstage doesn't know them, remembers that miss so
 * the request settles and isn't sent again, and fails as `NOT_FOUND` when the ref is read.
 * Peeking tells the two apart without throwing, which a server render couldn't catch.
 */
export function isMissing<V, R extends RecordRef>(
  fate: RecordReader<V, R>,
  view: V,
  ref: R | null | undefined,
): boolean {
  if (!ref || fate.peekView(view, ref)) {
    return false;
  }
  // Until the browser's saved cache has loaded, a peek finds nothing, even what the page's own
  // snapshot just brought. So a page hydrating then asks for the record itself.
  const restoring = fate.persistence?.getSnapshot().status === "restoring";
  return !restoring || !fate.store.read(toEntityId(ref.__typename, ref.id));
}
