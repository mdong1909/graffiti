/**
 * Graffiti UI's sections, in sidebar order, without their components, so the section page's
 * loader can check an address without loading every demo. Groups name what you're building, not
 * where a component comes from: a Mantine component and the Graffiti part built on it sit
 * together. Each id is the section's address, `/ui/<id>`, and has a component in `index.ts` and
 * an icon in `icons.ts`. `entries` names the section's entries in order: the index lists the
 * first few, and the section's header jumps to each.
 */
export const SECTION_GROUPS = [
  {
    group: "Foundations",
    items: [
      {
        id: "color",
        label: "Color",
        entries: ["Color scales", "Tool colors", "Series colors", "Semantic colors", "States"],
      },
      { id: "type", label: "Type", entries: ["Headings", "AnchorHeading", "Text", "Mono"] },
      {
        id: "shape",
        label: "Shape and space",
        entries: ["Radius", "Squircles", "Section spacing", "Divider"],
      },
      { id: "motion", label: "Motion", entries: ["Durations", "Easings", "Presets"] },
      {
        id: "icons",
        label: "Icons",
        entries: [
          "Phosphor",
          "simpleIcon",
          "pierreFileIcon",
          "Concept icons",
          "Glyph size",
          "NamedIcon",
          "ServiceIcon",
          "PickedIcon",
          "One icon per concept",
        ],
      },
      {
        id: "brand",
        label: "Brand",
        entries: ["GraffitiMark", "GraffitiLogo"],
      },
    ],
  },
  {
    group: "Layout",
    items: [
      {
        id: "pages",
        label: "Shell and pages",
        entries: [
          "AppHeader",
          "HeaderPath",
          "Sidebar",
          "TabBar",
          "PhoneMenu",
          "AccountMenu",
          "BellFace",
          "AppearancePanel",
          "AppearanceSettings",
          "ColorSchemeControl",
          "DebugDetailsButton",
          "StatusPage",
          "ErrorView",
          "ToolHomeToolbar",
          "ToolHomeEmpty",
          "EntityPage",
          "FactGrid",
          "DetailPage",
          "SketchIndex",
          "SideColumnLayout",
          "PageAccentWash",
          "Section",
          "Editable",
          "SectionButton",
        ],
      },
      {
        id: "homepage",
        label: "Homepage",
        entries: ["HomeSection", "PanelPreview", "Tile", "ReactionChips", "ConnectPrompt"],
      },
      {
        id: "panes",
        label: "Panes",
        entries: ["PaneSplit", "PaneHeader", "PanelRail", "PaneScroll"],
      },
      { id: "navigation", label: "Navigation", entries: ["Tabs"] },
      {
        id: "customize",
        label: "Customize",
        entries: ["EditModeBar", "SidebarPinned", "SidebarRecent"],
      },
      {
        id: "landing",
        label: "Landing pages",
        entries: ["LandingBand", "Depiction", "useScenePlay", "WindowFrame", "PlatformMark"],
      },
      { id: "catalog", label: "Catalog", entries: ["Catalog"] },
    ],
  },
  {
    group: "Data",
    items: [
      {
        id: "rows",
        label: "Rows",
        entries: [
          "ListRow",
          "RowStatus",
          "RowList",
          "EmptyNote",
          "RowSummary",
          "StoryByline",
          "DayDivider",
          "DayGroup",
          "ActivityLog",
          "EventLine",
          "DayDigest",
          "SentenceRow",
          "RowList in a menu",
          "Highlight",
          "SplitView",
        ],
      },
      {
        id: "people",
        label: "People and teams",
        entries: [
          "PersonAvatar",
          "AccountAvatar",
          "RecipientAvatar",
          "AvatarBadge",
          "AgentFace",
          "AgentName",
          "AgentLogo",
          "AgentMention",
          "AgentLine",
          "AgentPresence",
          "AgentCardBody",
          "PersonShortName",
          "Byline",
          "TeamMark",
          "ChatButton",
          "Read from fate",
        ],
      },
      {
        id: "presence",
        label: "Presence",
        entries: [
          "PresenceStack",
          "PresencePeopleList",
          "PresencePeopleButton",
          "TypingIndicator",
          "TypingHops",
          "RemoteCursor",
          "CursorTag",
          "RemoteCaret",
          "RemoteSelection",
          "useTextMarks",
          "FieldRing",
          "LiveDraft",
          "ClickRipple",
        ],
      },
      {
        id: "people-picker",
        label: "People picker",
        entries: ["PeoplePicker", "PersonMention", "useMentionCandidates", "usePeople"],
      },
      { id: "long-lists", label: "Long lists", entries: ["LongList", "LongGrid"] },
      {
        id: "tables",
        label: "Tables",
        entries: [
          "Table",
          "DataTable",
          "SelectionBar",
          "TablePages",
          "GroupedTable",
          "RowDetails",
          "EntryGrid",
          "SaveNote",
          "DayGrid",
          "TableFrame",
        ],
      },
      {
        id: "table-cells",
        label: "Table cells",
        entries: [
          "PersonCell",
          "MoneyCell",
          "DeadlineCell",
          "ProgressCell",
          "ChangeCell",
          "FileCell",
          "RowActions",
          "NoValue",
        ],
      },
      {
        id: "stats",
        label: "Stats and progress",
        entries: ["StatTiles", "ProgressLabel", "ProgressGrid", "Progress"],
      },
      { id: "charts", label: "Charts", entries: ["TimeChart", "Sparkline"] },
      {
        id: "engineering-charts",
        label: "Engineering charts",
        entries: [
          "Chart",
          "ChartRows",
          "TimeAxis",
          "ChartLink",
          "LinesAndAreas",
          "Bars",
          "Scatter",
          "Meters",
          "Histogram",
          "TraceWaterfall",
          "LogViewer",
          "EventLanes",
          "PercentileBands",
          "LatencyHeatmap",
          "BudgetBurn",
          "StatusMatrix",
          "FlameChart",
          "FlameGraph",
          "CallersAndCallees",
          "ServiceMap",
          "CiGantt",
          "TaskGraph",
          "Treemap",
          "Sankey",
        ],
      },
      {
        id: "benchmark-charts",
        label: "Benchmark charts",
        entries: ["BeforeAfter", "ChangePoints", "ParallelCoordinates"],
      },
      {
        id: "debugging-charts",
        label: "Debugging charts",
        entries: ["FlameGraph", "FlameChart", "SequenceDiagram", "MemoryTimeline", "RetainerTree"],
      },
      {
        id: "statistics-charts",
        label: "Statistics charts",
        entries: ["CorrelationMatrix", "Hexbin", "CohortTable"],
      },
      {
        id: "code-charts",
        label: "Code charts",
        entries: ["CommitGraph", "CodeChurn", "CoverageFile", "CoverageStrip", "DependencyMatrix"],
      },
      {
        id: "distribution-charts",
        label: "Distribution charts",
        entries: ["BoxPlot", "Violin", "Ridgeline", "CumulativeDistribution", "QqPlot"],
      },
      {
        id: "time",
        label: "Time",
        entries: [
          "RelativeTime",
          "CalendarDate",
          "ClockTime",
          "LiveFor",
          "TimeStrip",
          "TimeTrack",
          "TimeAxis",
          "SchedulePicker",
          "JobList",
          "ZoneLabel",
          "TimeZoneTimeline",
          "Timeline",
        ],
      },
    ],
  },
  {
    group: "Labels and marks",
    items: [
      {
        id: "badges",
        label: "Badges",
        entries: ["Badge", "CountBadge", "RelationshipBadge", "CatalogBadges", "ToolStageBadge"],
      },
      {
        id: "status",
        label: "Status",
        entries: [
          "StatusDot",
          "StatusDotOn",
          "StatusDots",
          "StatusIcon",
          "ToolUnreadMark",
          "Indicator",
        ],
      },
      {
        id: "marks",
        label: "Marks",
        entries: [
          "Mark",
          "OverlapStack",
          "ToolMark",
          "ThemeIcon",
          "PriorityMark",
          "IssueTypeMark",
          "TenureMark",
        ],
      },
      {
        id: "git",
        label: "Git and CI",
        entries: ["CiCheckMark", "CiCheckSummary", "GitHostMark", "MergeQueueRow"],
      },
    ],
  },
  {
    group: "Actions and forms",
    items: [
      {
        id: "buttons",
        label: "Buttons",
        entries: [
          "Button",
          "Button with an icon",
          "Button states",
          "ActionIcon",
          "CopyButton",
          "Disclosure",
          "FileButton",
          "Menu",
          "MenuFileItem",
          "Accordion",
        ],
      },
      { id: "menus", label: "Context menus", entries: ["ContextMenu", "NativeMenu"] },
      {
        id: "keyboard",
        label: "Keyboard",
        entries: [
          "KeyCaps",
          "ShortcutKeys",
          "ShortcutHint",
          "ShortcutTooltip",
          "shortcutAction",
          "ShortcutList",
          "SingleKeyShortcutsSwitch",
        ],
      },
      {
        id: "text-inputs",
        label: "Text inputs",
        entries: ["TextInput", "Textarea", "NumberInput", "TagsInput", "ColorInput", "ControlNote"],
      },
      { id: "pickers", label: "Pickers", entries: ["Select", "MultiSelect", "Combobox"] },
      {
        id: "search",
        label: "Search",
        entries: [
          "SearchBox",
          "SearchDialog",
          "GoToOptions",
          "ResultRow",
          "searchScopeChips",
          "useRemoteSearch",
          "FindBar",
        ],
      },
      {
        id: "choices",
        label: "Choices",
        entries: [
          "Checkbox",
          "Switch",
          "SegmentedControl",
          "ChoiceCards",
          "ChoiceField",
          "ChoiceTiles",
          "ChoiceSegments",
          "ChoiceSelect",
          "ResetToDefaults",
          "ScopeSwitch",
          "SourceToggles",
          "TimeWindow",
          "FilterMenu",
          "ListFilters",
          "ListHeader",
        ],
      },
      {
        id: "forms",
        label: "Forms",
        entries: [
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
        ],
      },
      {
        id: "form-fields",
        label: "Form fields",
        entries: [
          "MoneyInput",
          "PhoneInput",
          "DateRangeInput",
          "DurationInput",
          "CountedTextarea",
          "FileRequirements",
        ],
      },
      {
        id: "form-parts",
        label: "Form parts",
        entries: ["FieldGroup", "FormBar", "FormSteps", "AnswerReview", "EntryList", "RecordRow"],
      },
      {
        id: "limits",
        label: "Limits and usage",
        entries: ["LimitExplanation", "AdminUsage"],
      },
      {
        id: "access",
        label: "Manage access",
        entries: ["ManageAccess", "ManageAccessModal", "HolderPicker"],
      },
    ],
  },
  {
    group: "Overlays and feedback",
    items: [
      {
        id: "tips",
        label: "Tips",
        entries: [
          "HelpTip",
          "TipPopover",
          "AuditTip",
          "AuditButton",
          "AdminButton",
          "Hint",
          "TourCard",
        ],
      },
      {
        id: "overlays",
        label: "Overlays",
        entries: [
          "Popover",
          "Tooltip",
          "PopoverPanel",
          "FloatingPanel",
          "HelpPanel",
          "OverlaySections",
        ],
      },
      { id: "feedback", label: "Feedback", entries: ["Alert", "Notification"] },
      { id: "notices", label: "Notices", entries: ["Notice", "SiteBanner", "TurnFoot"] },
      {
        id: "connect",
        label: "Connect prompts",
        entries: ["createConnectUI", "ConnectPanel", "ConnectLine", "ConnectAboveLine"],
      },
      {
        id: "loading",
        label: "Loading",
        entries: [
          "Pending",
          "Skeletons",
          "FateLoading",
          "usePendingAction",
          "usePageBusy",
          "Loader",
        ],
      },
      {
        id: "uploads",
        label: "Uploads",
        entries: [
          "useFileUploads",
          "UploadButton",
          "UploadNotice",
          "CornerNotice",
          "AttachmentChip",
          "UploadRing",
          "FileDropZone",
          "PhotoUploadOverlay",
        ],
      },
      {
        id: "files",
        label: "Files",
        entries: ["FileTile", "FilePile", "FileCategoriesDialog", "CategoriesSection"],
      },
      {
        id: "signing",
        label: "Signing",
        entries: [
          "DocumentFrame",
          "DocumentName",
          "ShareLinksDialog",
          "RecipientRow",
          "FieldsPanel",
          "SignerMenu",
          "SignerList",
          "SignerDot",
        ],
      },
    ],
  },
  {
    group: "Content",
    items: [
      {
        id: "markdown",
        label: "Markdown and code",
        entries: [
          "Markdown",
          "CodeBlock",
          "CodeLines",
          "DiffBlock",
          "filePatches and editSize",
          "FileTree",
        ],
      },
      { id: "editor", label: "Editor", entries: ["Editor", "FormatToolbar", "SuggestionMenu"] },
      {
        id: "conversations",
        label: "Conversations",
        entries: [
          "ConversationThread",
          "ConversationPreview",
          "Compact",
          "CommentMargin",
          "CommentMarginGroup",
          "CommentMarginText",
          "ConversationSettings",
          "Closed lines",
          "ConversationSkeleton",
        ],
      },
      {
        id: "sources",
        label: "Sources",
        entries: ["HeaderServices", "ConnectPrompt", "SourceLink", "OpenInButton", "ReferenceCard"],
      },
      {
        id: "graffiti-cards",
        label: "Graffiti cards",
        entries: [
          "PersonCardBody",
          "TeamCardBody",
          "IdentityCardLayout",
          "PageFact",
          "UnreachableFact",
          "GraffitiCard",
          "graffitiCardIslands",
        ],
      },
      {
        id: "guides",
        label: "Guides",
        entries: ["NumberedSteps", "ControlLabel", "HelpKeyCard", "HelpFigure"],
      },
      {
        id: "whats-new",
        label: "What’s new",
        entries: [
          "WhatsNewSection",
          "WhatsNewList",
          "WhatsNewRow",
          "WhatsNewDot",
          "WhatsNewMenuItem",
        ],
      },
    ],
  },
  {
    group: "Agents",
    items: [
      {
        id: "messages",
        label: "Messages",
        entries: [
          "MessageRow",
          "MessageStack",
          "MessageEventLine",
          "AttachmentChip",
          "StreamCaret",
        ],
      },
      { id: "steps", label: "Steps", entries: ["StepRow", "StepGroup", "StepMark"] },
      {
        id: "requests",
        label: "Requests",
        entries: [
          "RequestCard",
          "ApprovalChain",
          "ApprovalHeading",
          "ApprovalFacts",
          "ApprovalCode",
          "ApprovalScope",
          "EvidenceChip",
          "EvidenceRequirements",
          "RequestAction",
          "RequestChoices",
        ],
      },
      { id: "composer", label: "Composer", entries: ["Composer", "UsageMeter", "DiffSize"] },
    ],
  },
] as const;

export type SectionId = (typeof SECTION_GROUPS)[number]["items"][number]["id"];

export type SectionGroupName = (typeof SECTION_GROUPS)[number]["group"];

type Section = { id: SectionId; label: string; entries: ReadonlyArray<string> };

const SECTIONS: ReadonlyArray<Section> = SECTION_GROUPS.flatMap(
  (group): ReadonlyArray<Section> => group.items,
);

/**
 * Old addresses of sections that were renamed, split, or merged, and the section each now
 * lives in, so links in docs and skills keep working. Ids never go away once linked.
 */
const SECTION_ALIASES: ReadonlyMap<string, SectionId> = new Map<string, SectionId>([
  ["foundations", "color"],
  ["actions", "buttons"],
  ["data", "tables"],
  ["lists", "rows"],
  ["inputs", "text-inputs"],
]);

/** The section `id` names, directly or through an old address, or `null` for none. */
export function sectionFor(id: string): Section | null {
  const canonical = SECTION_ALIASES.get(id) ?? id;
  return SECTIONS.find((section) => section.id === canonical) ?? null;
}

export function sectionHref(id: SectionId): `/ui/${SectionId}` {
  return `/ui/${id}`;
}
