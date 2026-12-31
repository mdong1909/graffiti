import type { ComponentType } from "react";

import { Access } from "./Access.tsx";
import { AiApps } from "./AiApps.tsx";
import { BadgesSection } from "./Badges.tsx";
import { BenchmarkCharts } from "./BenchmarkCharts.tsx";
import { BrandSection } from "./Brand.tsx";
import { Buttons } from "./Buttons.tsx";
import { Catalogs } from "./Catalogs.tsx";
import { Charts } from "./Charts.tsx";
import { Choices } from "./Choices.tsx";
import { CodeCharts } from "./CodeCharts.tsx";
import { Color } from "./Color.tsx";
import { Composers } from "./Composers.tsx";
import { Connect } from "./Connect.tsx";
import { ContextMenus } from "./ContextMenus.tsx";
import { Conversations } from "./Conversations.tsx";
import { Customize } from "./Customize.tsx";
import { DebuggingCharts } from "./DebuggingCharts.tsx";
import { DistributionCharts } from "./DistributionCharts.tsx";
import { Editor } from "./Editor.tsx";
import { EngineeringCharts } from "./EngineeringCharts.tsx";
import { EquipmentTiles } from "./EquipmentTiles.tsx";
import { EstateMaps } from "./EstateMaps.tsx";
import { Feedback } from "./Feedback.tsx";
import { Files } from "./Files.tsx";
import { FormFields } from "./FormFields.tsx";
import { FormParts } from "./FormParts.tsx";
import { Forms } from "./Forms.tsx";
import { GitSection } from "./Git.tsx";
import { GraffitiCardsSection } from "./GraffitiCards.tsx";
import { Guides } from "./Guides.tsx";
import { Homepage } from "./Homepage.tsx";
import { IconsSection } from "./IconsSection.tsx";
import { Issues } from "./Issues.tsx";
import { Keyboard } from "./Keyboard.tsx";
import { LandingPages } from "./LandingPages.tsx";
import { Limits } from "./Limits.tsx";
import type { SectionId } from "./list.ts";
import { Loading } from "./Loading.tsx";
import { LongLists } from "./LongLists.tsx";
import { MarkdownAndCode } from "./MarkdownAndCode.tsx";
import { MarksSection } from "./Marks.tsx";
import { Messages } from "./Messages.tsx";
import { Motion } from "./Motion.tsx";
import { Navigation } from "./Navigation.tsx";
import { Notices } from "./Notices.tsx";
import { Overlays } from "./Overlays.tsx";
import { Pages } from "./Pages.tsx";
import { Panes } from "./Panes.tsx";
import { PeopleAndTeams } from "./PeopleAndTeams.tsx";
import { PeoplePicking } from "./PeoplePicking.tsx";
import { Pickers } from "./Pickers.tsx";
import { Presence } from "./Presence.tsx";
import { RequestsSection } from "./Requests.tsx";
import { Rows } from "./Rows.tsx";
import { SearchSection } from "./Search.tsx";
import { Shape } from "./Shape.tsx";
import { Signing } from "./Signing.tsx";
import { SourcesSection } from "./Sources.tsx";
import { StatisticsCharts } from "./StatisticsCharts.tsx";
import { StatsAndProgress } from "./StatsAndProgress.tsx";
import { StatusSection } from "./Status.tsx";
import { Steps } from "./Steps.tsx";
import { TableCells } from "./TableCells.tsx";
import { Tables } from "./Tables.tsx";
import { TextInputs } from "./TextInputs.tsx";
import { Time } from "./Time.tsx";
import { Tips } from "./Tips.tsx";
import { TypeSection } from "./Type.tsx";
import { Uploads } from "./Uploads.tsx";
import { Vendors } from "./Vendors.tsx";
import { WhatsNew } from "./WhatsNew.tsx";

/**
 * Each section's component, by the id `list.ts` gives it. A section is one file in this folder:
 * add a shared component to the section it belongs in, or a new file, an id in `list.ts`, and
 * an entry here for a new family.
 */
export const SECTION_COMPONENTS: Record<SectionId, ComponentType> = {
  color: Color,
  brand: BrandSection,
  type: TypeSection,
  shape: Shape,
  motion: Motion,
  icons: IconsSection,
  badges: BadgesSection,
  status: StatusSection,
  marks: MarksSection,
  git: GitSection,
  tips: Tips,
  sources: SourcesSection,
  "graffiti-cards": GraffitiCardsSection,
  guides: Guides,
  "whats-new": WhatsNew,
  rows: Rows,
  charts: Charts,
  "engineering-charts": EngineeringCharts,
  "benchmark-charts": BenchmarkCharts,
  "debugging-charts": DebuggingCharts,
  "statistics-charts": StatisticsCharts,
  "code-charts": CodeCharts,
  "distribution-charts": DistributionCharts,
  time: Time,
  menus: ContextMenus,
  keyboard: Keyboard,
  loading: Loading,
  uploads: Uploads,
  equipment: EquipmentTiles,
  vendors: Vendors,
  "estate-map": EstateMaps,
  signing: Signing,
  "ai-apps": AiApps,
  files: Files,
  issues: Issues,
  forms: Forms,
  "form-fields": FormFields,
  "form-parts": FormParts,
  pages: Pages,
  catalog: Catalogs,
  people: PeopleAndTeams,
  presence: Presence,
  "people-picker": PeoplePicking,
  limits: Limits,
  access: Access,
  editor: Editor,
  conversations: Conversations,
  homepage: Homepage,
  markdown: MarkdownAndCode,
  messages: Messages,
  steps: Steps,
  requests: RequestsSection,
  notices: Notices,
  connect: Connect,
  composer: Composers,
  panes: Panes,
  buttons: Buttons,
  "text-inputs": TextInputs,
  pickers: Pickers,
  search: SearchSection,
  choices: Choices,
  "long-lists": LongLists,
  tables: Tables,
  "table-cells": TableCells,
  stats: StatsAndProgress,
  feedback: Feedback,
  overlays: Overlays,
  navigation: Navigation,
  customize: Customize,
  landing: LandingPages,
};
