import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { SettingsFrame } from "@graffiti/shell/layouts/SettingsFrame.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { SideColumnLayout } from "@graffiti/ui/SideColumnLayout";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { PersonCell } from "@graffiti/ui/tables/PersonCell";
import { RowDetails } from "@graffiti/ui/tables/RowDetails";
import { Box, Button, Group, NavLink, Select, Stack, TextInput } from "@mantine/core";
import {
  ChartBarIcon,
  ChartLineIcon,
  EnvelopeSimpleIcon,
  FilesIcon,
  GearSixIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  TrophyIcon,
  UsersIcon,
  UsersThreeIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import type { Person } from "../../estate/settings/people";
import { PEOPLE, ROLES } from "../../estate/settings/people";
import { SavedSetting } from "../../estate/settings/saved-setting";
import { BANNER_SETTINGS, BLOCKLIST_SETTINGS } from "../../estate/settings/settings";
import type { SketchInfo } from "../sketch";

import classes from "./admin.module.css";

export const sketch: SketchInfo = {
  title: "Admin",
  summary:
    "Gravity’s frame: settings first, saying who changed them, then the lists. A row opens beside its table.",
  tradeOff:
    "It matches the settings pages, but the banner loses its own colors and HTML for three tones.",
  status: "approved",
  order: 3,
};

export const Sketch = () => {
  const [pageId, setPageId] = useState("site");

  return (
    <Box py="lg">
      <SettingsFrame title="Admin">
        <SideColumnLayout
          sideWidth={180}
          narrow="stack"
          side={
            <nav className={classes.nav} aria-label="Admin">
              {PAGES.map(({ id, label, icon: PageIcon }) => (
                <NavLink
                  key={id}
                  component="button"
                  type="button"
                  className={classes.link}
                  label={label}
                  active={id === pageId}
                  aria-current={id === pageId ? "page" : undefined}
                  leftSection={
                    <PageIcon size={18} weight={id === pageId ? "duotone" : "regular"} />
                  }
                  onClick={() => setPageId(id)}
                />
              ))}
            </nav>
          }
        >
          {pageId === "site" && <SiteSettings />}
          {pageId === "people" && <People />}
          {pageId !== "site" && pageId !== "people" && (
            <EmptyNote bordered>Not drawn in this sketch</EmptyNote>
          )}
        </SideColumnLayout>
      </SettingsFrame>
    </Box>
  );
};

const SiteSettings = () => (
  <Sections>
    <Section title="Site banner" icon={MegaphoneIcon} card>
      {BANNER_SETTINGS.map((setting) => (
        <SavedSetting key={setting.key} setting={setting} />
      ))}
    </Section>
    <Section title="New accounts" icon={EnvelopeSimpleIcon} card>
      {BLOCKLIST_SETTINGS.map((setting) => (
        <SavedSetting key={setting.key} setting={setting} />
      ))}
    </Section>
  </Sections>
);

const People = () => {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = PEOPLE.filter(
    (person) =>
      `${person.name} ${person.email}`.toLowerCase().includes(query.trim().toLowerCase()) &&
      (role === null || person.role === role),
  );
  const index = rows.findIndex(({ id }) => id === openId);
  const person = rows[index];
  const previous = rows[index - 1];
  const next = index === -1 ? undefined : rows[index + 1];

  return (
    <Stack gap="md">
      <Group gap="xs">
        <TextInput
          flex="1 1 12rem"
          aria-label="Search people"
          placeholder="Name or email"
          leftSection={<MagnifyingGlassIcon size={16} />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <Select
          aria-label="Role"
          placeholder="Any role"
          data={ROLES}
          value={role}
          onChange={setRole}
          clearable
          w={176}
        />
      </Group>
      {rows.length > 0 ? (
        <DataTable
          label="People"
          columns={COLUMNS}
          rows={rows}
          openId={openId}
          onOpen={setOpenId}
        />
      ) : (
        <EmptyNote bordered>No one matches</EmptyNote>
      )}
      <RowDetails
        isOpen={person !== undefined}
        title={person?.name ?? ""}
        description={person?.email}
        facts={
          person
            ? [
                [
                  { label: "Role", value: person.role },
                  { label: "Documents", value: person.documents },
                ],
                [
                  { label: "Joined", value: formatDate(person.joinedAt) },
                  { label: "Last seen", value: <LastSeen person={person} /> },
                ],
              ]
            : []
        }
        action={
          <Button variant="default" fullWidth>
            Open account
          </Button>
        }
        onPrevious={previous && (() => setOpenId(previous.id))}
        onNext={next && (() => setOpenId(next.id))}
        onClose={() => setOpenId(null)}
      />
    </Stack>
  );
};

const LastSeen = ({ person }: { person: Person }) =>
  person.lastSeenAt ? formatDate(person.lastSeenAt) : <NoValue>Never</NoValue>;

const COLUMNS: ReadonlyArray<TableColumn<Person>> = [
  {
    key: "name",
    label: "Person",
    minWidth: 210,
    render: ({ name, email }) => <PersonCell name={name} detail={email} />,
  },
  {
    key: "role",
    label: "Role",
    minWidth: 150,
    render: ({ role }) => <Badge tone={role === "Admin" ? "accent" : "neutral"}>{role}</Badge>,
  },
  {
    key: "documents",
    label: "Documents",
    isNumber: true,
    render: ({ documents }) => documents,
  },
  {
    key: "lastSeen",
    label: "Last seen",
    minWidth: 120,
    render: (person) => <LastSeen person={person} />,
  },
];

const PAGES = [
  { id: "site", label: "Settings", icon: GearSixIcon },
  { id: "documents", label: "Documents", icon: FilesIcon },
  { id: "unsealed", label: "Unsealed", icon: WarningIcon },
  { id: "teams", label: "Teams", icon: UsersThreeIcon },
  { id: "people", label: "People", icon: UsersIcon },
  { id: "stats", label: "Stats", icon: ChartBarIcon },
  { id: "team-insights", label: "Team insights", icon: TrophyIcon },
  { id: "team-stats", label: "Team stats", icon: ChartLineIcon },
];
