import { accessInvitedEmail, accessRoleLabel } from "@graffiti/shared/access.ts";
import type {
  AccessChange,
  AccessDraft,
  AccessHolder,
  AccessRole,
  AccessRow,
} from "@graffiti/shared/access.ts";
import type { PeopleDirectory } from "@graffiti/shared/people/directory.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { HolderPicker } from "@graffiti/ui/HolderPicker";
import { ManageAccess } from "@graffiti/ui/ManageAccess";
import { ManageAccessModal } from "@graffiti/ui/ManageAccessModal";
import { usePeopleCandidates } from "@graffiti/ui/people";
import { Box, Button, Paper, Stack } from "@mantine/core";
import {
  FolderSimpleIcon,
  GlobeHemisphereWestIcon,
  LockSimpleIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { PersonName } from "../../app/client/identity/PersonName.tsx";
import { TeamMark } from "../../app/client/identity/TeamMark.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const ROLES: Array<AccessRole> = [
  { value: "viewer", label: "Viewer", description: "Sees the project and its pages" },
  { value: "member", label: "Member", description: "Also comments on its pages" },
  { value: "editor", label: "Editor", description: "Also edits its pages" },
];

function person(name: string, email: string): AccessHolder {
  return {
    key: `person:${email}`,
    name,
    // An app passes its linked name; `name` still labels the controls and the add field.
    title: <PersonName person={{ name, email: null, hasPhoto: false }} avatar={false} />,
    line: email,
    mark: <PersonAvatar person={{ name, email: null, hasPhoto: false }} size={32} />,
  };
}

function team(name: string, slug: string, size: number): AccessHolder {
  return {
    key: `team:${slug}`,
    name,
    line: `Team of ${size} people`,
    mark: <TeamMark team={{ name, slug: null }} size={32} />,
  };
}

const NAMEY = person("Namey McFakerson", "namey@example.com");
const FAKEY = person("Fakey McFakeface", "fakey@example.com");
const EXAMPLE_TEAM = team("Example Team", "example-team", 8);
const CANDIDATES = [FAKEY, team("Another Team", "another-team", 41), EXAMPLE_TEAM];

const HOUR = 3_600_000;

/** Made-up people a people source finds by name or email, for an app that invites by email. */
const PEOPLE_SOURCE: Pick<PeopleDirectory, "search"> = {
  search: async (query) => {
    const typed = query.toLowerCase();
    return [
      {
        id: "riley@example.com",
        name: "Riley Park",
        image: null,
        title: null,
        location: null,
        timeZone: null,
      },
      {
        id: "rina@example.com",
        name: "Rina Sato",
        image: null,
        title: null,
        location: null,
        timeZone: null,
      },
      {
        id: "maya@example.com",
        name: "Maya Lee",
        image: null,
        title: null,
        location: null,
        timeZone: null,
      },
    ].filter((each) => `${each.name} ${each.id}`.toLowerCase().includes(typed));
  },
};

/** Teams out of a list, for an app that shares only with people. */
const peopleOnly = <T extends AccessHolder>(holders: ReadonlyArray<T>) =>
  holders.filter((holder) => !holder.key.startsWith("team:"));

/**
 * A record with a rule's owner, two grants, everyone, and an inherited role, changing in place.
 * `people` leaves the teams out, for an app that shares only with people.
 */
function useDemoAccess({ people = false }: { people?: boolean } = {}) {
  const [now] = useState(() => Date.now());
  const [rows, setRows] = useState<Array<AccessRow>>(() => {
    const all: Array<AccessRow> = [
      {
        ...NAMEY,
        source: "rule",
        label: "Owner",
        why: "Owns the project",
        tip: "Set by the app’s rules",
      },
      { ...EXAMPLE_TEAM, source: "grant", role: "member" },
      { ...FAKEY, source: "grant", role: "editor" },
      {
        key: "everyone",
        name: "Everyone at the company",
        line: "Anyone signed in",
        icon: GlobeHemisphereWestIcon,
        source: "rule",
        label: "Can view",
        why: "Can view, because it’s listed",
        tip: "Set by the app’s rules",
      },
      {
        key: "role:admins",
        name: "Admins",
        line: "Role",
        icon: ShieldCheckIcon,
        source: "inherited",
        label: "Admin",
        from: "Admins",
        tip: "Change it where Admins is managed",
      },
    ];
    return people ? peopleOnly(all) : all;
  });
  const [changes, setChanges] = useState<Array<AccessChange>>([
    {
      key: "1",
      at: now - 2 * HOUR,
      sentence: "Namey McFakerson gave Fakey McFakeface editor access",
    },
    {
      key: "2",
      at: now - 26 * HOUR,
      sentence: "Namey McFakerson changed Example Team from viewer to member",
    },
    { key: "3", at: now - 50 * HOUR, sentence: "Namey McFakerson gave Example Team viewer access" },
  ]);
  const record = (sentence: string) =>
    setChanges((current) => [
      { key: String(Date.now()), at: Date.now(), sentence: `Namey McFakerson ${sentence}` },
      ...current,
    ]);
  const label = (role: string) => accessRoleLabel(ROLES, role).toLowerCase();
  return {
    record: { name: "Example project", kind: "Project", icon: FolderSimpleIcon },
    roles: ROLES,
    rows,
    changes,
    candidates: people ? peopleOnly(CANDIDATES) : CANDIDATES,
    holderKinds: people ? (["person"] as const) : undefined,
    // Applies the whole draft, as an app's one write does.
    onSave: async (draft: AccessDraft) => {
      const changed = new Map(draft.changed.map(({ row, role }) => [row.key, role]));
      const removed = new Set(draft.removed.map((row) => row.key));
      setRows((current) => [
        ...current.flatMap((row): Array<AccessRow> => {
          const role = changed.get(row.key);
          if (removed.has(row.key)) {
            return [];
          }
          return row.source === "grant" && role ? [{ ...row, role }] : [row];
        }),
        ...draft.added.map(({ holder, role }): AccessRow => ({ ...holder, source: "grant", role })),
      ]);
      for (const { holder, role } of draft.added) {
        record(
          accessInvitedEmail(holder)
            ? `invited ${holder.name} as ${label(role)}`
            : `gave ${holder.name} ${label(role)} access`,
        );
      }
      for (const { row, role } of draft.changed) {
        record(`changed ${row.name} from ${label(row.role)} to ${label(role)}`);
      }
      for (const row of draft.removed) {
        record(`removed ${row.name}’s access`);
      }
    },
  };
}

export function Access() {
  const inline = useDemoAccess();
  const peopleInline = useDemoAccess({ people: true });
  const found = usePeopleCandidates(PEOPLE_SOURCE);
  const modal = useDemoAccess();
  const [opened, setOpened] = useState(false);
  const [ending, setEnding] = useState(false);
  const [picked, setPicked] = useState<ReadonlyArray<AccessHolder>>([EXAMPLE_TEAM]);
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Manage access"
        description="Who can see and do what on one record, and the controls to change it."
        entries={["ManageAccess", "ManageAccessModal", "HolderPicker"]}
      />

      <Entry
        name="ManageAccess"
        from="@graffiti/ui/ManageAccess"
        purpose="People and teams with the role each holds, an add field that picks several at once, and the latest three changes at the foot. Adds, role changes, and removals wait, marked with Undo, until Save applies them together; Cancel drops them. Access that comes from a rule or a role shows a lock or shield and no controls. It holds no data, so the app passes rows and one write. Inline on a record’s settings page, where the footer shows only once something is staged."
        props={[
          ["roles", "the roles you can give; one shows as text"],
          ["rows", "grants, rules, and inherited roles"],
          ["title", "what a row draws instead of its name, like a PersonName"],
          [
            "candidates, onSearch",
            "who the add field finds; usePeopleCandidates from a people source",
          ],
          ["holderKinds", "people, teams, or both, and invite to add anyone by email"],
          ["onSave", "applies the draft all or nothing, resolving to an error message or nothing"],
          ["changes", "the latest, as the event log says them"],
        ]}
        insteadOf="a table of people with role selects built by hand"
        wide
      >
        <Variant label="Inline, with three roles to give">
          <Paper withBorder radius="lg" w={520} maw="100%">
            <ManageAccess {...inline} />
          </Paper>
        </Variant>
        <Variant label="People from a people source, and anyone else by email">
          <Paper withBorder radius="lg" w={520} maw="100%">
            <ManageAccess {...peopleInline} {...found} holderKinds={["person", "invite"]} />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="ManageAccessModal"
        from="@graffiti/ui/ManageAccessModal"
        purpose="ManageAccess as a 520px dialog, opened from a record’s ⋯ menu, filling the screen on phones. Its footer says Done until something is staged, then what Save does, Cancel, and Share or Save."
        props={[
          ["opened, onClose", "with ManageAccess’s own props"],
          [
            "footerAction",
            "a default button that ends the sharing, asking first; hidden once staged",
          ],
        ]}
      >
        <Variant label="Opened from a button">
          <div>
            <Button variant="default" onClick={() => setOpened(true)}>
              Manage access
            </Button>
          </div>
          <ManageAccessModal
            {...modal}
            opened={opened}
            onClose={() => setOpened(false)}
            footerAction={
              <Button
                variant="default"
                leftSection={<LockSimpleIcon size={16} />}
                onClick={() => setEnding(true)}
              >
                Make private…
              </Button>
            }
          />
          <ConfirmModal
            opened={ending}
            onClose={() => setEnding(false)}
            icon={LockSimpleIcon}
            title="Make private?"
            action="Make private"
            loadingLabel="Saving…"
            onConfirm={async () => setOpened(false)}
          >
            Fakey McFakeface and Example Team lose access.
          </ConfirmModal>
        </Variant>
      </Entry>

      <Entry
        name="HolderPicker"
        from="@graffiti/ui/HolderPicker"
        purpose="ManageAccess’s add field on its own: people and teams picked as chips with faces, found as you type, and an email that matches no one with invites. PeoplePicker is built on it."
        props={[
          ["value, onChange", "who’s picked"],
          ["candidates, onSearch", "who’s found for what’s typed"],
          ["taken", "who’s listed already, so it isn’t offered"],
          ["invites", "offers a full email that matches no one"],
        ]}
        insteadOf="a second chip field built from Combobox"
      >
        <Variant label="People and teams">
          <Box maw={480}>
            <HolderPicker
              value={picked}
              onChange={setPicked}
              candidates={CANDIDATES}
              placeholder="Add people or teams"
            />
          </Box>
        </Variant>
      </Entry>
    </Stack>
  );
}
