import { Button, Group, Text } from "@mantine/core";
import { useRouter } from "@void/react";

import { toHref } from "../url/href";
import { findSearchedList, formatListSearchPath } from "./searched-lists";

/** Over a list the header's search has searched: the words, and a way back to all of it. Nothing otherwise. */
export const ListSearch = () => {
  const router = useRouter();
  const list = findSearchedList(router.path);
  const words = list ? (router.query.get(list.param) ?? "") : "";

  if (!list || words === "") {
    return null;
  }

  return (
    <Group gap="xs" wrap="nowrap" justify="space-between">
      <Text size="sm" truncate>
        Matches for “{words}”
      </Text>
      <Button
        variant="subtle"
        color="gray"
        size="compact-sm"
        flex="none"
        onClick={() => void router.visit(toHref(formatListSearchPath(list, "", router.query)))}
      >
        Clear search
      </Button>
    </Group>
  );
};
