import type { AccessRole, AccessRow } from "@graffiti/shared/access.ts";
import type {
  ChoosePeopleProps,
  ConversationActions,
  ConversationGrantee,
} from "@graffiti/ui/conversations";
import { ManageAccessModal } from "@graffiti/ui/ManageAccessModal";
import { ChatsCircleIcon, CrownSimpleIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useState } from "react";

import { PersonAvatar } from "../../client/identity/PersonAvatar.tsx";
import { PersonName } from "../../client/identity/PersonName.tsx";
import type { PersonRowData } from "../../client/identity/PersonRow.tsx";
import { TeamMark } from "../../client/identity/TeamMark.tsx";
import type { Team } from "../../records.ts";
import { emailForUsername } from "../../shared/user.ts";
import { UNKNOWN_GRANTEE, granteeChanges } from "../permissions/grantee.ts";
import { useAccessCandidates } from "../permissions/useAccessCandidates.tsx";
import type { ConversationOwner } from "./owner.ts";
import { conversationPerson } from "./person.ts";
import { useTeamLeads } from "./teamLeads.ts";

/** The conversation's three rungs, from least to most (`CONVERSATION_GRANT_ROLES`). */
const ROLES: ReadonlyArray<AccessRole> = [
  { value: "viewer", label: "Viewer", description: "Reads the wall" },
  { value: "replier", label: "Replier", description: "Also replies to comments" },
  { value: "commenter", label: "Commenter", description: "Also starts new comments" },
];

/** Why Manage access names none of a team's leads. */
function noLeadsLine(why: Team["noAccessLeads"]): string {
  switch (why) {
    case "none":
      return fbs(
        "Backstage lists none.",
        "Under Team leads in Manage access, for a team with no contacts",
      );
    case "gone":
      return fbs(
        "Graffiti can’t find whoever Backstage lists.",
        "Under Team leads in Manage access, when no one Backstage lists as leading the team is in the directory any more",
      );
    default:
      return fbs(
        "Couldn’t load them from Backstage.",
        "Under Team leads in Manage access, when who leads the team couldn't be read",
      );
  }
}

/** Each of a team's leads, or one row saying why none is named. */
function leadRows(
  leads: ReadonlyArray<PersonRowData>,
  none: Team["noAccessLeads"],
  team: string,
): Array<AccessRow> {
  const row = {
    source: "rule",
    label: "Owner",
    why: fbs(
      ["Leads ", fbs.param("team", team)],
      "Why a team's lead is in Manage access for its wall, like Leads Workers",
    ),
    tip: "A team’s leads can always see, comment, and change these settings, and hide or restore comments. They’re its head and engineering manager in Backstage, or its first contact when it has neither.",
  } as const;
  return leads.length === 0
    ? [
        {
          ...row,
          key: "leads",
          name: "Team leads",
          line: noLeadsLine(none),
          icon: CrownSimpleIcon,
        },
      ]
    : leads.map((person) => ({
        ...row,
        key: `lead:${person.id}`,
        name: person.name ?? person.id,
        title: <PersonName person={person} avatar={false} />,
        line: emailForUsername(person.id),
        mark: <PersonAvatar person={person} size={32} />,
      }));
}

/** Who always has the conversation by its rules: its person, or admins. A team's are `leadRows`. */
function ownerRow(owner: Exclude<ConversationOwner, { kind: "team" }>): AccessRow {
  if (owner.kind === "sketch") {
    return {
      key: "admins",
      name: "Admins",
      line: "",
      icon: ShieldCheckIcon,
      source: "rule",
      label: "Owner",
      why: "Sketches have no author yet",
      tip: "Admins own a sketch’s comments until sketches have authors: they can always see, comment, change these settings, and hide or restore comments.",
    };
  }
  const email = emailForUsername(owner.username);
  return {
    key: `person:${email}`,
    name: owner.name,
    // The avatar beside it is the larger photo, so the name draws none of its own.
    title: <PersonName person={owner.person} avatar={false} />,
    line: email,
    mark: <PersonAvatar person={owner.person} size={32} />,
    source: "rule",
    label: "Owner",
    why: `It’s ${owner.firstName}’s profile`,
    tip: "The owner can always see, comment, and change these settings.",
  };
}

function chosenRow(chosen: ConversationGrantee): AccessRow {
  const person = conversationPerson({
    email: chosen.grantee,
    name: chosen.name,
    record: chosen.person,
  });
  return {
    key: `${chosen.kind}:${chosen.grantee}`,
    name: chosen.name,
    title: chosen.kind === "person" ? <PersonName person={person} avatar={false} /> : undefined,
    // A person People doesn't know is named by their email already, so don't repeat it.
    line:
      chosen.kind === "team" ? "Team" : chosen.name === chosen.grantee ? "Person" : chosen.grantee,
    mark:
      chosen.kind === "person" ? (
        <PersonAvatar person={person} size={32} />
      ) : (
        <TeamMark team={{ name: chosen.name, slug: chosen.grantee }} size={32} />
      ),
    source: "grant",
    role: chosen.role,
  };
}

const ADMINS: AccessRow = {
  key: "admins",
  name: "Admins",
  line: "",
  icon: ShieldCheckIcon,
  source: "inherited",
  label: "Moderator",
  from: "Graffiti’s admins",
  tip: "Admins see every conversation and can hide or restore comments.",
};

/**
 * Choose people, from a conversation's settings menu: Manage access with the conversation's three
 * rungs, its owner and admins shown by where their access comes from, and Save sending every
 * change through one `configure`.
 */
export function ConversationAccess({
  owner,
  ...props
}: AccessDialogProps & { owner: ConversationOwner }) {
  return owner.kind === "team" ? (
    <TeamAccess {...props} team={owner} />
  ) : (
    // A sketch's owners are the admins, so they're listed once.
    <AccessDialog {...props} owners={[ownerRow(owner)]} admins={owner.kind !== "sketch"} />
  );
}

/** Manage access on a team's wall, its leads named as the rule that gives them the wall has them. */
function TeamAccess({
  team: { slug, name },
  ...props
}: AccessDialogProps & { team: { slug: string; name: string } }) {
  const { leads, none } = useTeamLeads(slug);
  return <AccessDialog {...props} owners={leadRows(leads, none, name)} admins />;
}

type AccessDialogProps = ChoosePeopleProps & {
  /** The line under its name: "Wall on a profile". */
  kind: string;
  configure: ConversationActions["configure"];
};

function AccessDialog({
  conversation,
  name,
  opened,
  onClose,
  owners,
  admins,
  kind,
  configure,
}: AccessDialogProps & { owners: ReadonlyArray<AccessRow>; admins: boolean }) {
  const [query, setQuery] = useState("");
  const candidates = useAccessCandidates(query);
  return (
    <ManageAccessModal
      opened={opened}
      onClose={onClose}
      record={{ name, kind, icon: ChatsCircleIcon }}
      roles={ROLES}
      rows={[...owners, ...conversation.chosen.map(chosenRow), ...(admins ? [ADMINS] : [])]}
      changes={[]}
      candidates={candidates}
      onSearch={setQuery}
      onSave={(draft) => {
        const changes = granteeChanges(draft);
        if (!changes) {
          return Promise.resolve(UNKNOWN_GRANTEE());
        }
        // One write for every change, so they're saved together or not at all.
        return configure(conversation.id, {
          grants: changes.map(({ grantee, role }) => ({
            grantee:
              grantee.kind === "person"
                ? { kind: "person", email: grantee.id }
                : { kind: "team", slug: grantee.id },
            role: role === null ? null : rung(role),
          })),
        });
      }}
    />
  );
}

/** A role Manage access picked, as one of the three rungs; it only offers those. */
function rung(role: string): "viewer" | "replier" | "commenter" {
  return role === "commenter" || role === "replier" ? role : "viewer";
}
