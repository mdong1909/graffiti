import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { findPeople } from "../../../src/tools/people/find-people.server";
import { personPageRequests } from "../../../src/tools/people/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead<Props>((_c, { name }) => ({ title: name }));

export const loader = defineHandler(async (c) => {
  const { user, team } = await requirePermission(c, "estate.view");

  const [person] = await findPeople({
    viewerId: user.id,
    membership: {
      estateId: team.id,
      ...team.access,
    },
    ids: [c.req.param("id") ?? ""],
  });

  if (!person) {
    return c.notFound();
  }

  const { id, name } = person;

  return {
    ...(await loadFatePage(c, (fate) => personPageRequests.load(fate, id))),
    id,
    name,
  };
});
