import { UserIcon } from "@phosphor-icons/react";

import { defineTool } from "../define";
import { PEOPLE_PATH } from "./paths";

export default defineTool({
  name: "People",
  href: PEOPLE_PATH,
  icon: UserIcon,
  color: "blue",
  description: "Who’s who on the estate, and what each person is working on.",
  permission: "estate.view",
});
