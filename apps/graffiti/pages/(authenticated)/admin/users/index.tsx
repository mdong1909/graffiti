import { AdminPeople } from "~/client/admin/admin-people";
import { AppFatePage } from "~/client/fate/app-fate-page";

import type { Props } from "./index.server";

export default function AdminPeoplePage(page: Props) {
  return (
    <AppFatePage {...page} record="admin-users">
      {() => <AdminPeople />}
    </AppFatePage>
  );
}
