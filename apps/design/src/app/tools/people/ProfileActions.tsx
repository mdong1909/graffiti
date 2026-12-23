// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { EntityPageActions } from "@graffiti/shell/layouts/index.ts";
import type { EntityPageAction } from "@graffiti/shell/layouts/index.ts";
import { Pending } from "@graffiti/ui/loading/Pending";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { PencilSimpleIcon, TreeStructureIcon } from "@phosphor-icons/react";
import { useLiveView, useRequest, useView } from "react-fate";
import type { ViewRef } from "react-fate";

import { adminAction } from "../../client/admin/adminAction.tsx";
import { messageUnavailable, chatDmLink } from "../../client/identity/chatDm.ts";
import { firstName } from "../../client/identity/person.ts";
import { PersonChatDmView } from "../../client/identity/views.ts";
import { ServiceMark } from "../../client/services/ServiceMark.tsx";
import type { ProfileEditor } from "../../shared/profile-edit.ts";
import chat from "../chat/tool.ts";
import { integrationHref } from "../integrations/links.ts";
import { orgChartHref } from "./OrgChart.tsx";
import { ProfileEditView } from "./views.ts";

/**
 * What the viewer can do on a profile: Edit profile on their own; on anyone else's Message, then
 * Edit profile, marked as audited, for whoever may edit it (`editAs`). Then the org chart around
 * them. Until the profile is in, `person` is `undefined` and the row is the one it will have.
 */
export function ProfileActions({
  person: ref,
  username,
  self,
  onEdit,
}: {
  /** Data from a view that spreads in `ProfileEditView`. */
  person: ViewRef<"Person"> | undefined;
  username: string;
  self: boolean;
  onEdit?: (() => void) | undefined;
}) {
  const person = useLiveView(ProfileEditView, ref);
  const name = person?.name ?? username;
  const edit = editAction({ as: person?.editAs, self, firstName: firstName(name), onEdit });
  const orgChart: EntityPageAction = {
    label: "Org chart",
    icon: TreeStructureIcon,
    group: "open",
    href: orgChartHref(username),
  };
  if (self || person?.email === null) {
    return <EntityPageActions actions={[edit, orgChart]} />;
  }
  const loading = <EntityPageActions actions={[messageAction(name, undefined), edit, orgChart]} />;
  return person ? (
    <QuietErrorBoundary
      name="ProfileMessage"
      fallback={<EntityPageActions actions={[messageAction(name, null), edit, orgChart]} />}
      resetKey={username}
    >
      <Pending clientOnly detail="none" fallback={loading}>
        <MessageableActions username={username} name={name} others={[edit, orgChart]} />
      </Pending>
    </QuietErrorBoundary>
  ) : (
    loading
  );
}

/** The row once it's known whether there's a direct message to open, a lookup the page never waits for. */
function MessageableActions({
  username,
  name,
  others,
}: {
  username: string;
  name: string;
  others: ReadonlyArray<EntityPageAction | false>;
}) {
  const { person: ref } = useRequest({ person: { id: username, view: PersonChatDmView } });
  const href = chatDmLink(useView(PersonChatDmView, ref ?? undefined)?.chatDm);
  return <EntityPageActions actions={[messageAction(name, href), ...others]} />;
}

/** Message, waiting while `href` isn't known, and saying why where there's no message to open. */
function messageAction(name: string, href: string | null | undefined): EntityPageAction {
  return {
    label: `Message ${name} on Google Chat`,
    short: "Message",
    icon: chat.icon,
    mark: <ServiceMark service="google-chat" size={14} decorative />,
    group: "primary",
    ...(href === null
      ? { href: integrationHref("google-chat"), unavailable: messageUnavailable() }
      : { href }),
  };
}

/** Edit profile for whoever may, saying what's recorded when the profile is someone else's. */
function editAction({
  as,
  self,
  firstName: first,
  onEdit: onSelect,
}: {
  as: ProfileEditor | null | undefined;
  self: boolean;
  firstName: string;
  onEdit: (() => void) | undefined;
}): EntityPageAction | false {
  const edit: EntityPageAction = {
    label: "Edit profile",
    icon: PencilSimpleIcon,
    group: "primary",
    onSelect,
  };
  if (self) {
    return { ...edit, tour: "edit-profile" };
  }
  // Beside Message and the menu, with its marks for who may and what's recorded, there's room for
  // one word.
  const theirs = { ...edit, short: "Edit" };
  const audit = `${first} gets notified, and it’s recorded in the audit log.`;
  switch (as) {
    case "admin":
      return adminAction(theirs, audit);
    case "manager":
      return { ...theirs, audit: `Their manager: ${audit}` };
    case "skip-manager":
      return { ...theirs, audit: `Their skip-level manager: ${audit}` };
    default:
      return false;
  }
}
