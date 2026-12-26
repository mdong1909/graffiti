import { defineSetting, defineSettings } from "@graffiti/shared/admin/define.ts";
import { SettingsPanel } from "@graffiti/shell/admin/index.ts";
import type {
  AdminSettingsResult,
  JsonValue,
  SettingsActions,
} from "@graffiti/shell/admin/index.ts";
import { SettingsSwitch } from "@graffiti/shell/layouts/SettingsSwitch.tsx";
import type { SettingsScope } from "@graffiti/shell/layouts/SettingsSwitch.tsx";
import { ChoiceCards } from "@graffiti/ui/ChoiceCards";
import type { ChoiceCard } from "@graffiti/ui/ChoiceCards";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormRow } from "@graffiti/ui/FormRow";
import { FormSection } from "@graffiti/ui/FormSection";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SavedSettingsRow } from "@graffiti/ui/SavedSettingsRow";
import { Section } from "@graffiti/ui/Section";
import { SectionSettings } from "@graffiti/ui/SectionSettings";
import { SettingsLayout } from "@graffiti/ui/SettingsLayout";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useNow } from "@graffiti/ui/TimeProvider";
import {
  Button,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import {
  BookmarkSimpleIcon,
  FolderSimpleIcon,
  PushPinIcon,
  GearSixIcon,
  LinkSimpleIcon,
  PackageIcon,
  QuestionIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

import { CONCEPTS } from "../../app/client/concepts.ts";
import { OwnAvatar } from "../../app/client/identity/OwnAvatar.tsx";
import { ResultLink } from "../../app/client/search/ResultLink.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

type Pin = "link" | "bookmark" | "folder";

const PINS: ReadonlyArray<ChoiceCard<Pin>> = [
  { value: "link", label: "Link", description: "Any page, by its address.", icon: LinkSimpleIcon },
  {
    value: "bookmark",
    label: "Bookmark",
    description: "A page you’ve saved.",
    icon: BookmarkSimpleIcon,
  },
  { value: "folder", label: "Folder", description: "Groups other pins.", icon: FolderSimpleIcon },
];

type Demo = "form" | "wide" | "confirm" | "confirm-count" | "confirm-error" | "error" | null;

export function Forms() {
  const [open, setOpen] = useState<Demo>(null);
  const close = () => setOpen(null);
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Forms"
        description="Every dialog and the forms in them are built from these, so they share a header, a size scale, one left edge, and a footer that stays in view."
        entries={[
          "Dialog",
          "FormSection",
          "FormRow",
          "OverlayFooter",
          "ConfirmModal",
          "SettingsLayout",
          "SettingsSwitch",
          "SavedSettingsRow",
          "SettingsPanel",
          "SectionSettings",
        ]}
      />

      <Entry
        name="Dialog"
        from="@graffiti/ui/Dialog"
        purpose="Every form, list, details, or picker over the page: its icon, bare in the text’s color, the title, an optional line under it, FormSections, and a footer with the buttons. Escape leaves the dialog open while feedback is above it. Everything starts on one 20px edge. It fills the screen on phones, except a confirmation, and with onSubmit it’s one form, so Enter submits."
        props={[
          ["icon, title, description", "what it is, and a line under the title"],
          ["size", "xs 400px, sm 480px, md 560px, lg 720px, xl 1120px, or full"],
          ["actions", "icon buttons in the header, before close"],
          ["footer", "Cancel, then the main button"],
          ["note, error", "in the footer; an error replaces the note"],
          ["onSubmit", "so Enter submits"],
        ]}
        insteadOf="Mantine’s Modal, or a form and footer laid out by hand"
      >
        <Variant label="A form">
          <Button variant="default" onClick={() => setOpen("form")}>
            Add bookmark
          </Button>
        </Variant>
        <Variant label="Wide content">
          <Button variant="default" onClick={() => setOpen("wide")}>
            Add pin
          </Button>
        </Variant>
        <Variant label="With an error">
          <Button variant="default" onClick={() => setOpen("error")}>
            Edit folder
          </Button>
        </Variant>
      </Entry>

      <Entry
        name="FormSection"
        from="@graffiti/ui/FormSection"
        purpose="A group of fields in a Dialog: a Section on the dialog’s edge, with divider for a line above it. Its heading and action are Section’s; the Dialog demos above use it."
      />

      <Entry
        name="FormRow"
        from="@graffiti/ui/FormRow"
        purpose="A setting: its name and a line on what it does on the left, the control on the right, for switches, short selects, segmented controls, and buttons that open a picker. Text fields keep their own label above them."
        props={[
          ["label, description", "the setting and what it does"],
          ["help", "a tip beside the label"],
          ["error", "says the description is a problem"],
          ["children", "the control, or a function that labels it with the row"],
        ]}
        insteadOf="a Group with a label and a control pushed apart"
      >
        <Variant label="With a switch">
          <Frame>
            <FormSection>
              <FormRow
                label="Show when online"
                description="A dot on your photo while you’re active."
              >
                {({ labelId, descriptionId }) => (
                  <Switch
                    defaultChecked
                    aria-labelledby={labelId}
                    aria-describedby={descriptionId}
                  />
                )}
              </FormRow>
            </FormSection>
          </Frame>
        </Variant>
        <Variant label="With a segmented control">
          <Frame>
            <FormSection>
              <FormRow label="Clear after">
                {({ labelId }) => (
                  <SegmentedControl
                    size="xs"
                    aria-labelledby={labelId}
                    data={["Today", "This week", "Never"]}
                    defaultValue="Today"
                  />
                )}
              </FormRow>
            </FormSection>
          </Frame>
        </Variant>
        <Variant label="With a help tip">
          <Frame>
            <FormSection>
              <FormRow
                label="Require a reason"
                description="Changing it asks why."
                help="The reason is recorded in the audit log."
              >
                {({ labelId, descriptionId }) => (
                  <Switch aria-labelledby={labelId} aria-describedby={descriptionId} />
                )}
              </FormRow>
            </FormSection>
          </Frame>
        </Variant>
        <Variant label="With an error">
          <Frame>
            <FormSection>
              <FormRow label="Emoji" description="No emoji named :example-wave:." error>
                <Button size="xs" variant="default">
                  Pick
                </Button>
              </FormRow>
            </FormSection>
          </Frame>
        </Variant>
      </Entry>

      <Entry
        name="OverlayFooter"
        from="@graffiti/ui/OverlayFooter"
        purpose="The footer a Dialog or FloatingPanel draws from its footer prop. Render it yourself, last in the dialog, when the form’s state lives in a component inside it, so the state resets each time it opens."
        props={[
          ["note", "a line beside the actions"],
          ["error", "what went wrong, replacing the note"],
        ]}
      >
        <Variant label="With a note">
          <Frame>
            <OverlayFooter note="Name and title sync from Example HR.">
              <Button>Done</Button>
            </OverlayFooter>
          </Frame>
        </Variant>
        <Variant label="With an error">
          <Frame>
            <OverlayFooter
              note="Name and title sync from Example HR."
              error="Couldn’t save. Try again."
            >
              <Button variant="default">Cancel</Button>
              <Button>Save</Button>
            </OverlayFooter>
          </Frame>
        </Variant>
      </Entry>

      <Entry
        name="ConfirmModal"
        from="@graffiti/ui/ConfirmModal"
        purpose="The one confirmation, a small Dialog asking before something that can’t be undone, like deleting what someone else wrote: a trash icon, a short question, one line on what happens, with how many in bold when that’s what’s at stake, Cancel, and a red button named for the action. It closes once the action works; a failure shows in its footer and keeps it open."
        props={[
          ["title", "the question"],
          ["icon", "a trash icon unless given another"],
          ["action", "the red button’s label"],
          ["onConfirm", "resolves to an error message, or null once it worked"],
        ]}
        insteadOf="window.confirm, or a Dialog with a red button"
      >
        <Variant label="Asking first">
          <Button variant="default" onClick={() => setOpen("confirm")}>
            Delete post
          </Button>
        </Variant>
        <Variant label="When it fails">
          <Button variant="default" onClick={() => setOpen("confirm-error")}>
            Delete post
          </Button>
        </Variant>
        <Variant label="When how many matters">
          <Button variant="default" onClick={() => setOpen("confirm-count")}>
            Delete folder
          </Button>
        </Variant>
      </Entry>

      <Entry
        name="SettingsLayout"
        from="@graffiti/ui/SettingsLayout"
        purpose="A settings page’s body, inside SettingsFrame (@graffiti/shell/layouts/index.ts): Sections with card, with a list of them beside that follows the scroll, and links to settings pages of their own under it, the page shown marked current. Narrow, the list sits above the sections."
        props={[
          ["top", "above the list and as wide, in view with it, like a SettingsSwitch"],
          [
            "sections",
            "the sections on this page, each with its concept’s icon and color, or a tool for both; the current one fills with its color’s wash",
          ],
          ["tool", "the tool the page belongs to, for the current icon’s color"],
          ["links, linksLabel", "settings on pages of their own, each with an icon and color"],
          ["linkComponent", "the app’s router link"],
        ]}
        wide
      >
        <Variant label="Split across pages, this one current">
          <SettingsLayoutDemo />
        </Variant>
      </Entry>

      <Entry
        name="SettingsSwitch"
        from="@graffiti/shell/layouts/SettingsSwitch.tsx"
        purpose="Goes between a person’s own settings and the estate’s, as the top of a SettingsLayout. On the estate’s, note says who else can open them. Leave it out for someone who can’t open both."
        props={[
          ["value", "whose settings the page shows: you or team"],
          ["onChange", "opens the other page"],
          ["note", "who else sees the estate’s, under the switch"],
        ]}
      >
        <Variant label="On the estate’s settings, for an admin">
          <SettingsSwitchDemo />
        </Variant>
      </Entry>

      <Entry
        name="SavedSettingsRow"
        from="@graffiti/ui/SavedSettingsRow"
        purpose="A SettingsRow changed and saved on its own: its value, who changed it, its default, and Change, which opens the control under it. For a page of settings saved together, use FormBar."
        props={[
          ["value, format", "what it holds, and how the page says it"],
          ["standard, changed", "its default, which adds Reset, and who changed it"],
          ["renderControl", "the control that changes it"],
          ["onSave", "saves it, and answers with a message when it can’t"],
        ]}
        wide
      >
        <Variant label="Changed from its default">
          <SavedSettingsRowDemo />
        </Variant>
      </Entry>

      <Entry
        name="SettingsPanel"
        from="@graffiti/shell/admin/index.ts"
        purpose="An app’s admin settings page over @graffiti/shared/admin/define.ts: proposals waiting for a second admin, then each setting by section with where its value comes from, an editor fitted to its schema, and the values fixed in code. The app passes its data and its own mutations as actions."
        props={[
          ["result", "the settings, proposals, and fixed values; undefined while it loads"],
          ["sections", "each with how many values are fixed in code, for the placeholder"],
          ["definitions", "from defineSettings"],
          ["actions", "change, reset, propose, approve, and reject"],
          ["fixedViews", "the app’s own drawings of fixed values, by the view defineFixed names"],
          ["viewerAvatar", "the admin’s face, before “You” when they ask for a change"],
        ]}
        wide
      >
        <Variant label="Fixed values first, one drawn by the app; a changed setting with Reset to default; and a proposal waiting">
          <SettingsPanelDemo />
        </Variant>
        <Variant label="Loading: names and descriptions from the definitions, values as placeholders, and each section’s fixed rows">
          <Placeholder>
            <SettingsPanel
              result={undefined}
              sections={LOADING_SECTIONS}
              appName="Example"
              actions={DEMO_ACTIONS}
              definitions={LOADING_SETTINGS}
            />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="SectionSettings"
        from="@graffiti/ui/SectionSettings"
        purpose="Settings for one section of a page, like a profile’s Wall: a gear at the end of its heading opening switches and short choices that apply as they change."
        props={[["settings", "switches, and choices among a few values"]]}
        insteadOf="a Menu of settings built by hand in a heading"
      >
        <Variant label="In a section heading">
          <SectionSettingsDemo />
        </Variant>
      </Entry>

      <Dialog
        opened={open === "form"}
        onClose={close}
        icon={BookmarkSimpleIcon}
        title="Add bookmark"
        note="Only you see your bookmarks."
        onSubmit={(event) => {
          event.preventDefault();
          close();
        }}
        footer={
          <>
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button type="submit">Add</Button>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <TextInput label="Name" defaultValue="Namey’s example page" data-autofocus />
            <TextInput label="Link" defaultValue="https://example.com/namey" />
          </Stack>
        </FormSection>
      </Dialog>

      <Dialog
        opened={open === "wide"}
        onClose={close}
        icon={PushPinIcon}
        size="md"
        title="Add pin"
        description="Pins show in your sidebar, in the order you put them."
        footer={
          <>
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button onClick={close}>Add</Button>
          </>
        }
      >
        <FormSection>
          <Choices options={PINS} initial="link" />
        </FormSection>
      </Dialog>

      <ConfirmModal
        opened={open === "confirm"}
        onClose={close}
        title="Delete this post?"
        action="Delete"
        loadingLabel="Deleting…"
        onConfirm={() => Promise.resolve(null)}
      >
        It’s removed from Namey’s wall for everyone.
      </ConfirmModal>

      <ConfirmModal
        opened={open === "confirm-error"}
        onClose={close}
        title="Delete this post?"
        action="Delete"
        loadingLabel="Deleting…"
        onConfirm={() => Promise.resolve("Couldn’t delete the post. Try again.")}
      >
        It’s removed from Namey’s wall for everyone.
      </ConfirmModal>

      <ConfirmModal
        opened={open === "confirm-count"}
        onClose={close}
        title="Delete this folder?"
        action="Delete"
        loadingLabel="Deleting…"
        onConfirm={() => Promise.resolve(null)}
      >
        Its <b style={{ whiteSpace: "nowrap" }}>12 bookmarks</b> are deleted with it, for everyone.
      </ConfirmModal>

      <Dialog
        opened={open === "error"}
        onClose={close}
        icon={FolderSimpleIcon}
        title="Edit folder"
        error="Couldn’t save the folder. Try again."
        footer={
          <>
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button onClick={close}>Save</Button>
          </>
        }
      >
        <FormSection>
          <TextInput label="Name" defaultValue="Example projects" />
        </FormSection>
      </Dialog>
    </Stack>
  );
}

/**
 * The demo's settings, in sections whose ids start with `prefix`, so the loading variant's ids
 * differ from the first one's on the same page.
 */
function demoSettings(prefix: string) {
  return defineSettings({
    "limits.dailyUploads": defineSetting({
      section: `${prefix}limits`,
      label: "Daily uploads",
      description: "How many files one person may add in a day.",
      schema: z.number().int().min(0).max(1000),
      default: 20,
      tier: "careful",
    }),
    "network.approvedHosts": defineSetting({
      section: `${prefix}network`,
      label: "Approved network hosts",
      description:
        "Hosts a sandbox may reach. example.com is that host alone; *.example.com is every host under it.",
      schema: z.array(z.string()).max(200),
      default: ["registry.npmjs.org", "pypi.org"],
      tier: "two-admin",
    }),
  });
}

const DEMO_SETTINGS = demoSettings("");
const LOADING_SETTINGS = demoSettings("loading-");

const DAY = 24 * 60 * 60_000;

/**
 * The demo's settings read at `now`, so a change shows as days ago and a proposal as lapsing
 * days ahead, whichever clock the page runs on (demo mode's is frozen).
 */
const demoResult = (now: number): AdminSettingsResult => ({
  allowed: true,
  viewerEmail: "you@example.com",
  settings: [
    {
      key: "limits.dailyUploads",
      section: "limits",
      label: "Daily uploads",
      description: "How many files one person may add in a day.",
      tier: "careful",
      public: false,
      value: 40,
      default: 20,
      state: "override",
      override: {
        value: 40,
        expiresAt: now + 12 * DAY,
        updatedAt: now - 2 * DAY,
        updatedByEmail: "someone@example.com",
        proposedByEmail: null,
        note: "Teams uploading recordings hit the limit by noon.",
      },
      problem: null,
      maxExpiryMs: null,
    },
    {
      key: "network.approvedHosts",
      section: "network",
      label: "Approved network hosts",
      description:
        "Hosts a sandbox may reach. example.com is that host alone; *.example.com is every host under it.",
      tier: "two-admin",
      public: false,
      value: ["registry.npmjs.org", "pypi.org", "static.example.com"],
      default: ["registry.npmjs.org", "pypi.org"],
      state: "override",
      override: {
        value: ["registry.npmjs.org", "pypi.org", "static.example.com"],
        expiresAt: now + 9 * DAY,
        updatedAt: now - 5 * DAY,
        updatedByEmail: "someone@example.com",
        proposedByEmail: "you@example.com",
        note: "Until the assets move to our own host.",
      },
      problem: null,
      maxExpiryMs: null,
    },
  ],
  proposals: [
    {
      id: "demo",
      key: "network.approvedHosts",
      value: ["registry.npmjs.org", "pypi.org", "static.example.com", "crates.io"],
      reset: false,
      lastsMs: null,
      reason: "Rust builds fetch crates.",
      proposedByEmail: "someone@example.com",
      proposedAt: now - DAY,
      lapsesAt: now + 6 * DAY,
      status: "pending",
      decidedByEmail: null,
      decidedAt: null,
      note: null,
    },
  ],
  fixed: [
    {
      section: "network",
      label: "Never reachable",
      description: "Addresses, ports, and local names, whatever the list says.",
      value: ["IP addresses", "ports", "localhost"],
      file: "src/settings.ts",
    },
    {
      section: "network",
      label: "Package mirrors",
      description: "Where sandboxes fetch packages from first.",
      value: [
        { name: "npm", configured: true },
        { name: "PyPI", configured: false },
      ],
      file: "src/settings.ts",
      caption: "Set in the deploy’s secret",
      view: "mirrors",
    },
  ],
});

/** The demo's package mirrors, each with whether the deploy has its address. */
function MirrorsView({ value }: { value: JsonValue }) {
  const mirrors = Array.isArray(value) ? value : [];
  return (
    <Stack gap={6}>
      {mirrors.map((mirror) =>
        mirror && typeof mirror === "object" && !Array.isArray(mirror) ? (
          <Group key={String(mirror.name)} gap={8} wrap="nowrap">
            <PackageIcon size={16} />
            <Text size="sm" fw={600} w={56}>
              {String(mirror.name)}
            </Text>
            <StatusDot state={mirror.configured ? "operational" : "outage"} />
            <Text size="xs" c={mirror.configured ? "var(--mantine-color-text)" : "dimmed"}>
              {mirror.configured ? "Configured" : "Not configured"}
            </Text>
          </Group>
        ) : null,
      )}
    </Stack>
  );
}

const FIXED_VIEWS = { mirrors: MirrorsView };

const settled = () =>
  new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), 400);
  });

const DEMO_ACTIONS: SettingsActions = {
  change: settled,
  reset: settled,
  propose: settled,
  approve: settled,
  reject: settled,
};

const DEMO_SECTIONS = [
  { id: "limits", label: "Limits", icon: CONCEPTS.limit.icon, color: CONCEPTS.limit.color },
  {
    id: "network",
    label: "Network",
    icon: CONCEPTS.domain.icon,
    color: CONCEPTS.domain.color,
    fixed: 2,
  },
];
const LOADING_SECTIONS = DEMO_SECTIONS.map((section) => ({
  ...section,
  id: `loading-${section.id}`,
}));

function SavedSettingsRowDemo() {
  const [value, setValue] = useState("The office is closed December 25 and 26.");
  return (
    <Section card>
      <SavedSettingsRow
        label="Message"
        description="One line across the top of every page."
        value={value}
        format={(message) => message || "No banner"}
        standard=""
        changed="Changed by Namey McFakerson on Dec 21, 2026."
        renderControl={(control) => (
          <TextInput
            aria-label="Message"
            value={control.value}
            onChange={(event) => control.onChange(event.currentTarget.value)}
          />
        )}
        onSave={async (next) => setValue(next)}
      />
    </Section>
  );
}

function SettingsSwitchDemo() {
  const [scope, setScope] = useState<SettingsScope>("team");
  return <SettingsSwitch value={scope} onChange={setScope} note="Only admins can open these." />;
}

function SettingsLayoutDemo() {
  return (
    <SettingsLayout
      sections={[]}
      links={[
        {
          label: "General",
          href: "/ui/forms",
          icon: CONCEPTS.setting.icon,
          color: CONCEPTS.setting.color,
        },
        {
          label: "Admin settings",
          href: "/admin",
          icon: CONCEPTS.admin.icon,
          color: CONCEPTS.admin.color,
        },
        { label: "Help", href: "/help", icon: QuestionIcon },
      ]}
      linksLabel="Settings"
      linkComponent={ResultLink}
    >
      <Section id="demo-general" title="General" icon={GearSixIcon} card>
        <SettingsRow label="Time zone" value="Pacific Time" />
        <SettingsRow label="Week starts on" value="Monday" />
      </Section>
    </SettingsLayout>
  );
}

function SettingsPanelDemo() {
  const now = useNow();
  if (now === null) {
    return null;
  }
  return (
    <SettingsPanel
      result={demoResult(now)}
      sections={DEMO_SECTIONS}
      appName="Example"
      actions={DEMO_ACTIONS}
      definitions={DEMO_SETTINGS}
      fixedViews={FIXED_VIEWS}
      viewerAvatar={<OwnAvatar size={18} />}
    />
  );
}

function SectionSettingsDemo() {
  const [notify, setNotify] = useState(true);
  const [shown, setShown] = useState(true);
  const [rows, setRows] = useState("5");
  return (
    <Group justify="space-between" w={360} maw="100%">
      <Title order={2} size="h6" c="dimmed" fw={500}>
        Wall
      </Title>
      <SectionSettings
        label="Wall settings"
        settings={[
          { label: "Notify me about new posts", checked: notify, onChange: setNotify },
          { label: "Show wall", checked: shown, onChange: setShown },
          {
            label: "Posts shown",
            value: rows,
            choices: ["3", "5", "8", "10"].map((count) => ({ value: count, label: count })),
            onChange: setRows,
          },
        ]}
      />
    </Group>
  );
}

function Choices<T extends string>({
  options,
  initial,
}: {
  options: ReadonlyArray<ChoiceCard<T>>;
  initial: T;
}) {
  const [value, setValue] = useState(initial);
  return <ChoiceCards label="Kind" value={value} onChange={setValue} options={options} />;
}

/** A dialog's width and edge, so sections and footers show inset as they would in one. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <Paper withBorder radius="lg" w={480} maw="100%" style={{ overflow: "hidden" }}>
      {children}
    </Paper>
  );
}
