import equipmentTypes from "../../tools/equipment/fate.server";
import { equipmentMutations } from "../../tools/equipment/mutations.server";
import envelopeTypes from "../../tools/esignature/documents/fate.server";
import { envelopeMutations } from "../../tools/esignature/documents/mutations.server";
import recipientSuggestionsTypes from "../../tools/esignature/documents/recipient-suggestions.fate.server";
import envelopeEditorTypes from "../../tools/esignature/editor/fate.server";
import { envelopeEditorMutations } from "../../tools/esignature/editor/mutations.server";
import feedTypes from "../../tools/feed/fate.server";
import { feedMutations } from "../../tools/feed/mutations.server";
import { feedbackMutations } from "../../tools/feedback/mutations.server";
import fileCopyTypes from "../../tools/files/copy.fate.server";
import filesTypes from "../../tools/files/fate.server";
import { filesMutations } from "../../tools/files/mutations.server";
import fileSearchTypes from "../../tools/files/search.fate.server";
import issueDraftsTypes from "../../tools/issues/drafts.fate.server";
import issuesTypes from "../../tools/issues/fate.server";
import { issuesMutations } from "../../tools/issues/mutations.server";
import projectTypes from "../../tools/issues/projects.fate.server";
import mapTypes from "../../tools/map/fate.server";
import { mapMutations } from "../../tools/map/mutations.server";
import tendersTypes from "../../tools/tenders/fate.server";
import { tendersMutations } from "../../tools/tenders/mutations.server";
import vendorConversationTypes from "../../tools/vendors/conversation.fate.server";
import { conversationMutations } from "../../tools/vendors/conversation.mutations.server";
import vendorsTypes from "../../tools/vendors/fate.server";
import { vendorsMutations } from "../../tools/vendors/mutations.server";
import { adminMutations } from "./admin/mutations";
// Every area's fate types and mutations, the tools' included. fate's client generator runs `server.ts` in Node, where
// `import.meta.glob` does not exist, so an area is listed here by hand; `areas.test.ts` fails until it is.
import adminTypes from "./admin/types";
import { aiAccessMutations } from "./ai-access/mutations";
import aiAccessTypes from "./ai-access/types";
import appVersionTypes from "./app-version/types";
import { notificationsMutations } from "./notifications/mutations";
import notificationsTypes from "./notifications/types";
import searchTypes from "./search/types";
export * from "./search/types";
import { searchMutations } from "./search/mutations";
import teamAnalyticsTypes from "./team-analytics/types";
import { teamMutations } from "./team/mutations";
import teamTypes from "./team/types";
import { viewerMutations } from "./viewer/mutations";
import viewerTypes from "./viewer/types";

export * from "./admin/mutations";
export * from "./admin/types";
export * from "./ai-access/mutations";
export * from "./ai-access/types";
export * from "./app-version/types";
export * from "../../tools/equipment/mutations.server";
export * from "../../tools/equipment/fate.server";
export * from "../../tools/esignature/editor/mutations.server";
export * from "../../tools/esignature/editor/fate.server";
export * from "../../tools/esignature/documents/mutations.server";
export * from "../../tools/esignature/documents/fate.server";
export * from "../../tools/esignature/documents/recipient-suggestions.fate.server";
export * from "../../tools/feed/mutations.server";
export * from "../../tools/feed/fate.server";
export * from "../../tools/feedback/mutations.server";
export * from "../../tools/files/mutations.server";
export * from "../../tools/files/fate.server";
export * from "../../tools/files/copy.fate.server";
export * from "../../tools/files/search.fate.server";
export * from "../../tools/issues/mutations.server";
export * from "../../tools/issues/drafts.fate.server";
export * from "../../tools/issues/projects.fate.server";
export * from "../../tools/issues/fate.server";
export * from "../../tools/map/mutations.server";
export * from "../../tools/map/fate.server";
export * from "../../tools/tenders/mutations.server";
export * from "../../tools/tenders/fate.server";
export * from "../../tools/vendors/conversation.fate.server";
export * from "../../tools/vendors/conversation.mutations.server";
export * from "../../tools/vendors/mutations.server";
export * from "../../tools/vendors/fate.server";
export * from "./notifications/mutations";
export * from "./notifications/types";
export * from "./search/mutations";
export * from "./team-analytics/types";
export * from "./team/mutations";
export * from "./team/types";
export * from "./viewer/mutations";
export * from "./viewer/types";

export const AREA_TYPES = [
  ...envelopeTypes,
  ...envelopeEditorTypes,
  ...adminTypes,
  ...aiAccessTypes,
  ...appVersionTypes,
  ...equipmentTypes,
  ...feedTypes,
  ...filesTypes,
  ...fileCopyTypes,
  ...fileSearchTypes,
  ...searchTypes,
  ...issueDraftsTypes,
  ...projectTypes,
  ...issuesTypes,
  ...mapTypes,
  ...notificationsTypes,
  ...recipientSuggestionsTypes,
  ...teamAnalyticsTypes,
  ...teamTypes,
  ...tendersTypes,
  ...vendorsTypes,
  ...vendorConversationTypes,
  ...viewerTypes,
];

export const AREA_MUTATIONS = {
  ...envelopeMutations,
  ...envelopeEditorMutations,
  ...adminMutations,
  ...aiAccessMutations,
  ...equipmentMutations,
  ...feedMutations,
  ...feedbackMutations,
  ...filesMutations,
  ...issuesMutations,
  ...mapMutations,
  ...notificationsMutations,
  ...searchMutations,
  ...teamMutations,
  ...tendersMutations,
  ...vendorsMutations,
  ...conversationMutations,
  ...viewerMutations,
};
