import { Loader } from "@mantine/core";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { ListRow } from "./ListRow.tsx";

/**
 * First in a list drawn from several services, while one of them hasn't answered yet and the others
 * have: which it is, and that its things join the list. One that didn't answer at all is an
 * `UnreachableServiceRow`.
 */
export function SlowServiceRow({ mark, service }: { mark: ReactNode; service: string }) {
  return (
    <ListRow
      mark={mark}
      title={fbs(
        ["Loading ", fbs.param("service", service)],
        "Row at the top of a list while one of the services it's drawn from, like Jira, hasn't answered yet",
      )}
      summary={fbs(
        "Its lines join the list when they arrive",
        "Under “Loading Jira”, at the top of a list that already shows what other services have",
      )}
      time={<Loader size={16} />}
    />
  );
}
