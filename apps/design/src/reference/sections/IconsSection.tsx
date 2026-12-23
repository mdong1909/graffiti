import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import {
  BlogPostIcon,
  LimitIcon,
  PagerIcon,
  RemovedSecretIcon,
  ReviewIcon,
  SnailIcon,
} from "@graffiti/ui/conceptIcons";
import type { Concept as ConceptDefinition } from "@graffiti/ui/concepts";
import { GlyphComparison } from "@graffiti/ui/GlyphComparison";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { NamedIcon } from "@graffiti/ui/NamedIcon";
import { pierreFileIcon } from "@graffiti/ui/pierreFileIcon";
import { PIERRE_FILE_ICONS } from "@graffiti/ui/pierreFileIcons";
import type { PierreFileIconToken } from "@graffiti/ui/pierreFileIcons";
import { pierreFileIconToken } from "@graffiti/ui/pierreFileIconToken";
import { RowList } from "@graffiti/ui/RowList";
import { RowStatus } from "@graffiti/ui/RowStatus";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { Group, SegmentedControl, SimpleGrid, Stack, Table, Text } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  ArrowSquareOutIcon,
  ArticleIcon,
  BellIcon,
  BookOpenTextIcon,
  BugIcon,
  CaretDownIcon,
  CheckCircleIcon,
  GaugeIcon,
  HouseIcon,
  KeyIcon,
  LifebuoyIcon,
  LinkBreakIcon,
  LinkSimpleIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PhoneIcon,
  RabbitIcon,
  PlugsConnectedIcon,
  PushPinIcon,
  QuestionIcon,
  TicketIcon,
  TrashIcon,
  UserFocusIcon,
  WarningIcon,
  XIcon,
  ScrollIcon,
  TableIcon,
} from "@phosphor-icons/react";
import type { Icon, IconWeight } from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { siGitlab, siGrafana, siKubernetes, siTerraform } from "simple-icons";

import { ServiceIcon } from "../../app/client/catalog/ServiceIcon.tsx";
import type { ServiceIconSource } from "../../app/client/catalog/ServiceIcon.tsx";
import { CONCEPTS as GRAFFITI_CONCEPTS } from "../../app/client/concepts.ts";
import type { GraffitiConceptId } from "../../app/client/concepts.ts";
import { IssueTypeMark } from "../../app/client/home/IssueTypeMark.tsx";
import { IconCatalog } from "../../app/client/icons/IconCatalog.tsx";
import { PickedIcon } from "../../app/client/icons/PickedIcon.tsx";
import { serviceLook } from "../../app/client/services/serviceLook.ts";
import { KIND_LOOKS } from "../../app/tools/changes/looks.ts";
import { SOURCE_LOOKS } from "../../app/tools/news/looks.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

// Integrations' marks come from their definitions, like everywhere else.
const JiraIcon = serviceLook("jira").icon;
const ConfluenceIcon = serviceLook("confluence").icon;
const GithubIcon = serviceLook("github").icon;
const GitlabIcon = serviceLook("gitlab").icon;
const BackstageIcon = serviceLook("backstage").icon;

const SIZES = [
  { size: 12, use: "12" },
  { size: 14, use: "14" },
  { size: 16, use: "16" },
  { size: 18, use: "18" },
  { size: 20, use: "20" },
] as const;

const BRANDS = [
  { icon: simpleIcon(siTerraform), name: "Terraform", color: "violet" },
  { icon: simpleIcon(siKubernetes), name: "Kubernetes", color: "blue" },
  { icon: simpleIcon(siGrafana), name: "Grafana", color: "orange" },
] as const;

const SERVICE_GROUPS: ReadonlyArray<{
  label: string;
  samples: ReadonlyArray<{ label: string; service: ServiceIconSource }>;
}> = [
  {
    label: "Components, by type",
    samples: [
      { label: "Service", service: { kind: "component", type: "service" } },
      { label: "Worker", service: { kind: "component", type: "service", tags: ["worker"] } },
      { label: "Website", service: { kind: "component", type: "website" } },
      { label: "Library", service: { kind: "component", type: "library" } },
      { label: "Database", service: { kind: "component", type: "clickhouse-cluster" } },
      { label: "Inserter", service: { kind: "component", type: "clickhouse-inserter" } },
      { label: "Container image", service: { kind: "component", type: "container-image" } },
      { label: "Model", service: { kind: "component", type: "model" } },
      { label: "MCP server", service: { kind: "component", type: "mcp-server" } },
      { label: "Tool", service: { kind: "component", type: "tool" } },
      { label: "CLI", service: { kind: "component", type: "cli" } },
      { label: "Documentation", service: { kind: "component", type: "documentation" } },
      { label: "Third party", service: { kind: "component", type: "3rd-party" } },
      { label: "Cron job", service: { kind: "component", type: "cronjob" } },
    ],
  },
  {
    label: "Other kinds",
    samples: [
      { label: "API", service: { kind: "api" } },
      { label: "System", service: { kind: "system" } },
      { label: "Domain", service: { kind: "domain" } },
      { label: "Resource", service: { kind: "resource" } },
    ],
  },
  {
    label: "Any other type",
    samples: [{ label: "Component", service: { kind: "component", type: null } }],
  },
];

type Concept = {
  concept: string;
  use: ReadonlyArray<{ icon: Icon; name: string }>;
  /** What it replaces, or a note on when each applies. */
  not: string;
};

/** The icons table from the design audit: one icon per concept. */
const CONCEPTS: ReadonlyArray<Concept> = [
  {
    concept: "Open elsewhere",
    use: [{ icon: ArrowSquareOutIcon, name: "ArrowSquareOut" }],
    not: "ArrowUpRight",
  },
  {
    concept: "GitHub, GitLab",
    use: [
      { icon: GithubIcon, name: 'serviceLook("github")' },
      { icon: GitlabIcon, name: 'serviceLook("gitlab")' },
    ],
    not: "a mark imported again",
  },
  {
    concept: "Jira",
    use: [
      { icon: JiraIcon, name: 'serviceLook("jira"), the service' },
      { icon: TicketIcon, name: "Ticket, the tool" },
    ],
    not: "Kanban",
  },
  {
    concept: "Confluence and wiki",
    use: [
      { icon: ConfluenceIcon, name: 'serviceLook("confluence"), the service' },
      { icon: BookOpenTextIcon, name: "BookOpenText, pages" },
    ],
    not: "FileText",
  },
  {
    concept: "Backstage",
    use: [{ icon: BackstageIcon, name: 'serviceLook("backstage")' }],
    not: "UsersThree, the Teams tool’s",
  },
  { concept: "Runbook", use: [{ icon: LifebuoyIcon, name: "Lifebuoy" }], not: "BookOpen" },
  {
    concept: "Help",
    use: [{ icon: QuestionIcon, name: "Question" }],
    not: "Lifebuoy, the runbook’s",
  },
  {
    concept: "Delete, remove",
    use: [
      { icon: TrashIcon, name: "Trash, in menus" },
      { icon: XIcon, name: "X, on a row" },
    ],
    not: "Either one in the other’s place",
  },
  {
    concept: "Edit",
    use: [{ icon: PencilSimpleIcon, name: "PencilSimple" }],
    not: "PencilSimpleLine, NotePencil",
  },
  {
    concept: "Copy link",
    use: [{ icon: LinkSimpleIcon, name: "LinkSimple" }],
    not: "Copy, which copies anything else",
  },
  {
    concept: "Refresh, reset",
    use: [
      { icon: ArrowClockwiseIcon, name: "ArrowClockwise" },
      { icon: ArrowCounterClockwiseIcon, name: "ArrowCounterClockwise" },
    ],
    not: "ArrowsClockwise",
  },
  {
    concept: "Connect",
    use: [{ icon: PlugsConnectedIcon, name: "PlugsConnected" }],
    not: "Plug, Plugs",
  },
  {
    concept: "Review",
    use: [{ icon: ReviewIcon, name: "ReviewIcon" }],
    not: "UserFocus, Eye, MagnifyingGlass",
  },
  {
    concept: "Removed secret",
    use: [{ icon: RemovedSecretIcon, name: "RemovedSecretIcon" }],
    not: "EyeSlash, LockKey",
  },
  { concept: "Near a limit", use: [{ icon: LimitIcon, name: "LimitIcon" }], not: "Gauge" },
  { concept: "Blog post", use: [{ icon: BlogPostIcon, name: "BlogPostIcon" }], not: "Article" },
  {
    concept: "Throwback",
    use: [{ icon: ScrollIcon, name: "Scroll" }],
    not: "ClockCounterClockwise, Recent’s",
  },
  { concept: "Schema", use: [{ icon: TableIcon, name: "Table" }], not: "TreeStructure" },
];

const CONCEPT_ICONS = [
  { icon: ReviewIcon, name: "ReviewIcon", color: "violet" },
  { icon: LimitIcon, name: "LimitIcon", color: "grape" },
  { icon: BlogPostIcon, name: "BlogPostIcon", color: "cyan" },
  { icon: PagerIcon, name: "PagerIcon", color: "orange" },
  { icon: RemovedSecretIcon, name: "RemovedSecretIcon", color: "gray" },
  { icon: SnailIcon, name: "SnailIcon", color: "yellow" },
] as const;

/** Each glyph of our own beside the Phosphor icon it's drawn instead of. */
const OWN_GLYPHS: ReadonlyArray<{ id: GraffitiConceptId; nearest: Icon; reason: string }> = [
  {
    id: "review",
    nearest: UserFocusIcon,
    reason: "Its person in focus reads as a profile, not a request.",
  },
  { id: "wikiBlog", nearest: ArticleIcon, reason: "Its article reads as any page, not a post." },
  {
    id: "onCall",
    nearest: PhoneIcon,
    reason: "Phosphor has no pager, and its phone reads as a call.",
  },
  { id: "limit", nearest: GaugeIcon, reason: "Its gauge reads as speed." },
  {
    id: "removedSecret",
    nearest: KeyIcon,
    reason: "Its key alone reads as a secret that’s there.",
  },
];

/** The concept list, grouped as people look for a concept. */
const CONCEPT_GROUPS: ReadonlyArray<{ title: string; ids: ReadonlyArray<GraffitiConceptId> }> = [
  { title: "Graffiti itself", ids: ["graffiti", "home", "pin", "customize", "tour", "admin"] },
  {
    title: "People and teams",
    ids: ["person", "orgChart", "newPerson", "team", "availability", "timeZone"],
  },
  {
    title: "Work",
    ids: [
      "ticket",
      "service",
      "mergeRequest",
      "merged",
      "review",
      "deploy",
      "alert",
      "incident",
      "onCall",
      "inbox",
    ],
  },
  {
    title: "Content",
    ids: [
      "wiki",
      "wikiBlog",
      "news",
      "watching",
      "emoji",
      "app",
      "feedback",
      "activity",
      "writing",
      "sketch",
      "search",
      "chatSpace",
    ],
  },
  {
    title: "Time and state",
    ids: [
      "time",
      "date",
      "recent",
      "throwback",
      "waiting",
      "approval",
      "link",
      "private",
      "removedSecret",
    ],
  },
  {
    title: "Settings and admin",
    ids: [
      "setting",
      "proposal",
      "access",
      "audit",
      "integration",
      "signIn",
      "domain",
      "limit",
      "schema",
      "shortcuts",
    ],
  },
];

/** A concept's mark, its glyph sized here so a brand's mark draws at full size. */
function ConceptMark({ look }: { look: { icon: Icon; color: ConceptDefinition["color"] } }) {
  return (
    <Mark color={look.color}>
      <look.icon size={16} />
    </Mark>
  );
}

/** One group of the concept list: each concept's mark, name, ID, where it shows, and its owner. */
function ConceptGroup({ title, ids }: { title: string; ids: ReadonlyArray<GraffitiConceptId> }) {
  return (
    <Stack gap="var(--graffiti-section-heading-gap)">
      <Group gap={8}>
        <Text fz="sm" fw={600}>
          {title}
        </Text>
        <Text fz="xs" c="dimmed">
          {ids.length}
        </Text>
      </Group>
      <RowList bordered>
        {ids.map((id) => {
          const concept: ConceptDefinition = GRAFFITI_CONCEPTS[id];
          return (
            <ListRow
              key={id}
              mark={<ConceptMark look={concept} />}
              title={
                <Group gap={8} wrap="nowrap" component="span">
                  <span>{concept.label}</span>
                  <Text span fz="xs" ff="monospace" c="dimmed">
                    {id}
                  </Text>
                </Group>
              }
              summary={concept.use}
              time={
                concept.from ? (
                  <Text span fz="xs" c="dimmed">
                    → {concept.from}
                  </Text>
                ) : concept.color === "gray" ? (
                  <Text span fz="xs" c="dimmed">
                    Neutral
                  </Text>
                ) : undefined
              }
            />
          );
        })}
      </RowList>
    </Stack>
  );
}

/** Families of kinds that keep their own tables rather than joining the concept list. */
function ConceptFamilies() {
  const kinds = [KIND_LOOKS.code, KIND_LOOKS.config, KIND_LOOKS.gate, KIND_LOOKS.dns];
  const sources = [
    SOURCE_LOOKS.hub,
    SOURCE_LOOKS.wiki,
    SOURCE_LOOKS.changelog,
    SOURCE_LOOKS.announcement,
  ];
  return (
    <Group gap={28} wrap="wrap">
      <Group gap={6}>
        {["bug", "story", "task", "epic"].map((type) => (
          <IssueTypeMark key={type} type={type} />
        ))}
        <Text fz="sm">Issue types</Text>
      </Group>
      <Group gap={6}>
        {kinds.map((look) => (
          <ConceptMark key={look.label} look={look} />
        ))}
        <Text fz="sm">Change kinds</Text>
      </Group>
      <Group gap={6}>
        {sources.map((look) => (
          <ConceptMark key={look.noun} look={look} />
        ))}
        <Text fz="sm">News sources</Text>
      </Group>
    </Group>
  );
}

/**
 * A glyph drawn by hand on Phosphor's 256 grid, following the size rule in the icons skill:
 * a device's 16 corners, regular strokes centered on half pixels (8 + 16n), and a dot of 12.
 */
function ExampleGlyph({ size = 16, weight = "regular" }: { size?: number; weight?: IconWeight }) {
  const bold = weight === "bold";
  return (
    <svg
      viewBox="0 0 256 256"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={bold ? 24 : 16}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x={40} y={56} width={176} height={144} rx={16} />
      <path d="M88 104h80M136 152h32" />
      <circle cx={88} cy={152} r={bold ? 16 : 12} fill="currentColor" stroke="none" />
    </svg>
  );
}

type CheckedGlyph = ComponentType<{ size?: number; weight?: IconWeight }>;

const CHECKED_GLYPHS: ReadonlyArray<{ icon: CheckedGlyph; name: string; kind: string }> = [
  { icon: HouseIcon, name: "House", kind: "Phosphor" },
  { icon: BellIcon, name: "Bell", kind: "Phosphor" },
  { icon: GitlabIcon, name: "GitLab", kind: "Phosphor" },
  { icon: simpleIcon(siGitlab), name: "GitLab", kind: "Brand" },
  { icon: JiraIcon, name: "Jira", kind: "Brand" },
  { icon: BRANDS[1].icon, name: "Kubernetes", kind: "Brand" },
  { icon: ExampleGlyph, name: "Pager", kind: "Custom" },
];

const CHECKED_SIZES = [16, 20, 24, 32] as const;
const LOUPE = 112;

const LOUPE_SVG = {
  viewBox: "0 0 256 256",
  width: LOUPE,
  height: LOUPE,
  fill: "none",
  strokeWidth: 1,
  style: { position: "absolute", inset: 0 },
  "aria-hidden": true,
} as const;

/** A pixel grid of `cells` across, drawn under the glyph. */
function PixelGrid({ cells }: { cells: number }) {
  const step = 256 / cells;
  const lines = Array.from({ length: cells - 1 }, (_, i) => (i + 1) * step);
  return (
    <svg {...LOUPE_SVG} stroke="var(--mantine-color-default-border)">
      {lines.map((at) => (
        <path key={at} d={`M${at} 0V256M0 ${at}H256`} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** Phosphor's keylines and, dashed, the live area, drawn over the glyph. */
function Keylines() {
  return (
    <svg {...LOUPE_SVG} stroke="var(--mantine-color-blue-5)" strokeOpacity={0.8}>
      <circle cx={128} cy={128} r={96} vectorEffect="non-scaling-stroke" />
      <rect x={40} y={40} width={176} height={176} vectorEffect="non-scaling-stroke" />
      <rect x={32} y={48} width={192} height={160} vectorEffect="non-scaling-stroke" />
      <rect x={48} y={32} width={160} height={192} vectorEffect="non-scaling-stroke" />
      <rect
        x={24}
        y={24}
        width={208}
        height={208}
        stroke="var(--mantine-color-red-5)"
        strokeDasharray="3 3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Each glyph enlarged under Phosphor's grid, then at the sizes it's drawn at. */
function GlyphChecker() {
  const [cells, setCells] = useState("16");
  const [weight, setWeight] = useState<IconWeight>("regular");
  return (
    <Stack gap="md">
      <Group gap="sm">
        <SegmentedControl
          size="xs"
          value={cells}
          onChange={setCells}
          data={CHECKED_SIZES.map((size) => ({ value: String(size), label: `${size}px grid` }))}
        />
        <SegmentedControl
          size="xs"
          value={weight}
          onChange={(value) => setWeight(value === "bold" ? "bold" : "regular")}
          data={[
            { value: "regular", label: "Regular" },
            { value: "bold", label: "Bold" },
          ]}
        />
      </Group>
      <Group gap="md" align="flex-start">
        {CHECKED_GLYPHS.map(({ icon: Glyph, name, kind }) => (
          <Stack key={`${kind}-${name}`} gap={8} align="center">
            <div style={{ position: "relative", width: LOUPE, height: LOUPE }}>
              <PixelGrid cells={Number(cells)} />
              <div style={{ position: "relative", display: "flex" }}>
                <Glyph size={LOUPE} weight={weight} />
              </div>
              <Keylines />
            </div>
            <Group gap={8} align="flex-end" wrap="nowrap">
              {CHECKED_SIZES.map((size) => (
                <Glyph key={size} size={size} weight={weight} />
              ))}
            </Group>
            <Labeled label={kind}>
              <Text size="sm">{name}</Text>
            </Labeled>
          </Stack>
        ))}
      </Group>
    </Stack>
  );
}

/** A label under something drawn, for the size and type cells. */
const FILE_NAMES = [
  "app.config.ts",
  "Button.tsx",
  "package.json",
  "Dockerfile",
  "README.md",
  "styles.scss",
  "schema.graphql",
  "main.rs",
  "notes",
];

/** Each sample file name with its icon, made here once rather than during render. */
const FILE_NAME_ICONS = FILE_NAMES.map((fileName) => ({
  fileName,
  FileIcon: pierreFileIcon(pierreFileIconToken(fileName), { colored: true }),
}));

/** Every icon in one color and in its own, made here once rather than during render. */
const FILE_TOKEN_ICONS = Object.keys(PIERRE_FILE_ICONS)
  .filter((token): token is PierreFileIconToken => token in PIERRE_FILE_ICONS)
  .map((token) => ({
    token,
    Glyph: pierreFileIcon(token),
    Colored: pierreFileIcon(token, { colored: true }),
  }));

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap={4} align="center">
      {children}
      <Text size="xs" c="dimmed" ff="monospace">
        {label}
      </Text>
    </Stack>
  );
}

/** Phosphor, brand marks for what Phosphor lacks, a catalog entity's icon, and one icon per concept. */
export function IconsSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Icons"
        description="Phosphor first, Simple Icons for a brand Phosphor has no logo for, Pierre’s icons for file types, and one icon for each concept."
        entries={[
          "Phosphor",
          "simpleIcon",
          "pierreFileIcon",
          "Concepts",
          "Concept icons",
          "GlyphComparison",
          "Glyph size",
          "NamedIcon",
          "ServiceIcon",
          "PickedIcon",
          "One icon per concept",
        ]}
      />

      <Entry
        name="Phosphor"
        from="@phosphor-icons/react"
        imports={`import { BellIcon } from "@phosphor-icons/react"`}
        purpose="Graffiti’s icons. Import the names ending in Icon, size each to the words beside it, and keep the regular weight unless one below fits."
        props={[
          ["size", "14 beside small words, 16 in rows and buttons, 18 or 20 for a tool"],
          ["weight", "bold, duotone, or fill, each for one reason"],
          ["aria-hidden", "when words beside it say the same"],
        ]}
        insteadOf="an SVG drawn by hand, or a second icon set"
      >
        <Variant label="Sizes">
          <Group gap="lg" align="flex-end">
            {SIZES.map(({ size, use }) => (
              <Labeled key={size} label={use}>
                <BellIcon size={size} />
              </Labeled>
            ))}
          </Group>
        </Variant>
        <Variant label="Regular, the default">
          <Group gap="sm">
            <BellIcon size={16} />
            <MagnifyingGlassIcon size={16} />
            <PushPinIcon size={16} />
          </Group>
        </Variant>
        <Variant label="Bold, for 12px icons and carets">
          <Group gap={4} wrap="nowrap">
            <Text size="sm">Example Team</Text>
            <CaretDownIcon size={12} weight="bold" />
          </Group>
        </Variant>
        <Variant label="Bold, inside a small mark">
          <Group gap="sm">
            <Mark color="red" icon={BugIcon} label="Bug" />
            <Mark color="blue" icon={BookOpenTextIcon} label="Wiki page" />
          </Group>
        </Variant>
        <Variant label="Duotone, in an error or empty page’s large mark">
          <Mark color="blue" icon={LinkBreakIcon} size="lg" label="Not found" />
        </Variant>
        <Variant label="Fill, for a status, or a toggle that’s on">
          <Group gap="sm">
            <CheckCircleIcon size={16} weight="fill" color="var(--mantine-color-teal-6)" />
            <WarningIcon size={16} weight="fill" color="var(--mantine-color-yellow-6)" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="simpleIcon"
        from="@graffiti/ui/simpleIcon"
        purpose="A Simple Icons brand mark drawn like a Phosphor icon, taking the same props and the current color. An integration’s mark comes from its definition: read it with serviceLook rather than drawing it again."
        props={[["icon", "a mark from simple-icons, like siJira"]]}
        insteadOf="a full-color logo"
      >
        <Variant label="Beside its name, in the tool’s color">
          <Group gap="lg">
            {BRANDS.map(({ icon: Brand, name, color }) => (
              <Group key={name} gap={6} wrap="nowrap" style={toolColorVars(color)}>
                <Brand size={18} color="var(--tool-color)" />
                <Text size="sm">{name}</Text>
              </Group>
            ))}
          </Group>
        </Variant>
        <Variant label="In a Mark">
          <Group gap="sm">
            {BRANDS.map(({ icon: Brand, name, color }) => (
              <Mark key={name} color={color} icon={Brand} label={name} />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="pierreFileIcon"
        from="@graffiti/ui/pierreFileIcon"
        purpose="A file type’s icon from Pierre’s file tree, the one @graffiti/ui/markdown draws, taking Phosphor’s props and the current color. With colored, it takes the color Pierre’s colored set gives it. pierreFileIconToken (@graffiti/ui/pierreFileIconToken) finds a file’s icon from its name or path, as Pierre’s tree does."
        props={[
          ["token", "the icon’s name in Pierre, like typescript"],
          ["colored", "draws it in its color, unless given a color"],
        ]}
        insteadOf="an icon picked by hand for a file’s extension"
      >
        <Variant label="A file’s icon by its name">
          <Group gap="lg">
            {FILE_NAME_ICONS.map(({ fileName, FileIcon }) => (
              <Group key={fileName} gap={6} wrap="nowrap">
                <FileIcon size={16} />
                <Text size="sm" ff="monospace">
                  {fileName}
                </Text>
              </Group>
            ))}
          </Group>
        </Variant>
        <Variant label="Every icon, in one color and in its own">
          <Group gap="md">
            {FILE_TOKEN_ICONS.map(({ token, Glyph, Colored }) => (
              <Group key={token} gap={6} wrap="nowrap" w={150}>
                <Glyph size={16} />
                <Colored size={16} />
                <Text size="xs" ff="monospace" c="dimmed">
                  {token}
                </Text>
              </Group>
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="Concepts"
        from="packages/ui/src/concepts.ts"
        imports={`import { CONCEPTS } from "../../app/client/concepts.ts"`}
        purpose="One icon and one color for each idea Graffiti names in many places, so a mark, a line, a chip, and a shortcut group about it all look the same. Read a concept’s look from CONCEPTS rather than picking one; a concept a tool or source owns reads that definition. SHARED_CONCEPTS holds the ones every app shares, and an app spreads them into its own list with defineConcepts."
        props={[
          ["icon and color", "what every mark about it draws; gray for a fact every row has"],
          ["label and use", "its name, and where it shows"],
          ["from", "the tool, source, or service that owns its look, through ownedConcept"],
        ]}
        insteadOf="an icon and a color picked for one place"
        wide
      >
        <Variant label="Every concept">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing={20} verticalSpacing={24}>
            {CONCEPT_GROUPS.map((group) => (
              <ConceptGroup key={group.title} title={group.title} ids={group.ids} />
            ))}
          </SimpleGrid>
        </Variant>
        <Variant label="Families keep their own tables">
          <ConceptFamilies />
        </Variant>
      </Entry>

      <Entry
        name="Concept icons"
        from="@graffiti/ui/conceptIcons"
        imports={`import { ReviewIcon } from "@graffiti/ui/conceptIcons"`}
        purpose="Icons for concepts Phosphor has no icon for, drawn to its grid and weights and taking the same props. ReviewIcon never draws bold, so its lines stay apart in a mark or a row status. Draw another with drawnIcon from @graffiti/ui/drawnIcon, checked with Glyph size below."
        insteadOf="the nearest Phosphor icon when it means something else"
      >
        <Variant label="Beside their names">
          <Group gap="lg">
            {CONCEPT_ICONS.map(({ icon: ConceptIcon, name }) => (
              <Group key={name} gap={6} wrap="nowrap">
                <ConceptIcon size={16} />
                <Text size="sm" ff="monospace">
                  {name}
                </Text>
              </Group>
            ))}
          </Group>
        </Variant>
        <Variant label="In a Mark and a row status">
          <Group gap="sm">
            {CONCEPT_ICONS.map(({ icon: ConceptIcon, name, color }) => (
              <Mark key={name} color={color} icon={ConceptIcon} label={name} />
            ))}
            <RowStatus kind="review" />
            <RowStatus kind="limit" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="GlyphComparison"
        from="@graffiti/ui/GlyphComparison"
        purpose="A glyph of our own in every weight at 32, 24, 20, and 16, each size over Phosphor’s nearest icon, so its strokes and size can be checked against Phosphor’s. It draws no card of its own."
        props={[
          ["label and look", "the concept’s name, glyph, and color"],
          ["nearest", "the Phosphor icon it’s drawn instead of"],
          ["reason", "why that icon doesn’t read right, in one line"],
        ]}
        insteadOf="checking a new glyph at one size"
        wide
      >
        <Variant label="Every glyph of our own">
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={32} verticalSpacing={32}>
            {OWN_GLYPHS.map((glyph) => (
              <GlyphComparison
                key={glyph.id}
                label={GRAFFITI_CONCEPTS[glyph.id].label}
                look={GRAFFITI_CONCEPTS[glyph.id]}
                nearest={glyph.nearest}
                reason={glyph.reason}
              />
            ))}
            <GlyphComparison
              label="Slower"
              look={{ icon: SnailIcon, color: "yellow" }}
              nearest={RabbitIcon}
              reason="Phosphor has no snail, and its rabbit reads as faster."
            />
          </SimpleGrid>
        </Variant>
      </Entry>

      <Entry
        name="Glyph size"
        purpose="Checks glyphs against Phosphor’s 256-unit grid: the live area (dashed), the circle, square, and rectangle keylines, and the pixel grid at the size picked. A glyph drawn by hand or a brand mark should fill it like the Phosphor icons beside it, with straight edges on the grid. The rule is in the icons skill, under Drawing a glyph."
        insteadOf="sizing or padding a glyph by eye"
        wide
      >
        <Variant label="Phosphor, brand marks, and a glyph drawn by hand">
          <GlyphChecker />
        </Variant>
      </Entry>

      <Entry
        name="NamedIcon"
        from="@graffiti/ui/NamedIcon"
        purpose="A Phosphor icon named in data, for an icon someone picked or a sketch’s mark, which a page reads as a name rather than importing. Each loads on its own the first time it’s drawn, from the hand-picked set in @graffiti/ui/namedIcons."
        props={[
          ["name", "a name in the set, like Rocket"],
          ["size and color", "taken from around it when left out, as in a Mark"],
          ["fallback", "while it loads, or for a name that has left the set"],
        ]}
        insteadOf="importing every Phosphor icon to look one up by name"
      >
        <Variant label="In a Mark, as a sketch’s mark">
          <Group gap="sm">
            <Mark color="plum">
              <NamedIcon name="Planet" />
            </Mark>
            <Mark color="indigo">
              <NamedIcon name="Lock" />
            </Mark>
            <Mark color="cyan">
              <NamedIcon name="User" />
            </Mark>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ServiceIcon"
        from="apps/design/src/app/client/catalog/ServiceIcon.tsx"
        imports={`import { ServiceIcon } from "../../app/client/catalog/ServiceIcon.tsx"`}
        purpose="A catalog entity’s icon, from its kind, Backstage type, and tags: a bolt for anything tagged as a Worker, else its type’s icon, else a cube. Every service row, tile, search result, and page header draws it."
        props={[["service", "kind, type, and tags, from the entity"]]}
      >
        {SERVICE_GROUPS.map(({ label, samples }) => (
          <Variant key={label} label={label}>
            <Group gap="md">
              {samples.map(({ label: name, service }) => (
                <Group key={name} gap={6} wrap="nowrap">
                  <ServiceIcon service={service} size={16} color="var(--mantine-color-dimmed)" />
                  <Text size="sm">{name}</Text>
                </Group>
              ))}
            </Group>
          </Variant>
        ))}
      </Entry>

      <Entry
        name="PickedIcon"
        from="apps/design/src/app/client/icons/PickedIcon.tsx"
        imports={`import { PickedIcon } from "../icons/PickedIcon"`}
        purpose="An icon someone picked from the emoji picker, drawn from its code: a service’s mark from its registry. A color comes last in the code; the text’s color is left out."
        props={[
          ["code", "brand-jira, brand-jira-orange, without colons"],
          ["size", "1.15em by default, to sit in a line of text"],
        ]}
        insteadOf="a hand-picked list of icons"
      >
        <Variant label="In a line of text">
          <Text size="sm">
            Built with <PickedIcon code="brand-gitlab-orange" /> and filed in{" "}
            <PickedIcon code="brand-jira" />.
          </Text>
        </Variant>
        <Variant label="Every icon">
          <IconCatalog />
        </Variant>
      </Entry>

      <Entry
        name="One icon per concept"
        purpose="Where several icons could say the same thing, use the one listed, never the ones after it."
        wide
      >
        <Variant label="Use, and what it replaces">
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing={6}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Concept</Table.Th>
                  <Table.Th>Use</Table.Th>
                  <Table.Th>Not</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {CONCEPTS.map(({ concept, use, not }) => (
                  <Table.Tr key={concept}>
                    <Table.Td>
                      <Text size="sm">{concept}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Stack gap={4}>
                        {use.map(({ icon: ConceptIcon, name }) => (
                          <Group key={name} gap={6} wrap="nowrap">
                            <ConceptIcon size={16} />
                            <Text size="sm" ff="monospace">
                              {name}
                            </Text>
                          </Group>
                        ))}
                      </Stack>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" c="dimmed">
                        {not}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Variant>
      </Entry>
    </Stack>
  );
}
