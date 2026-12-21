import { adminMutations } from './admin/mutations';
// Every area's fate types and mutations. fate's client generator runs `server.ts` in Node, where
// `import.meta.glob` does not exist, so an area is listed here by hand; `areas.test.ts` fails until it is.
import adminTypes from './admin/types';
import { envelopeEditorMutations } from './envelope-editor/mutations';
import envelopeEditorTypes from './envelope-editor/types';
import { envelopeMutations } from './envelope/mutations';
import envelopeTypes from './envelope/types';
import { external2faMutations } from './external-2fa/mutations';
import external2faTypes from './external-2fa/types';
import folderTypes from './folder/types';
import { organisationMutations } from './organisation/mutations';
import organisationTypes from './organisation/types';
import recipientSuggestionsTypes from './recipient-suggestions/types';
import teamAnalyticsTypes from './team-analytics/types';
import { teamEmailMutations } from './team-email/mutations';
import teamEmailTypes from './team-email/types';
import { teamMutations } from './team/mutations';
import teamTypes from './team/types';
import { viewerMutations } from './viewer/mutations';
import viewerTypes from './viewer/types';
import { webhookMutations } from './webhook/mutations';
import webhookTypes from './webhook/types';

export * from './admin/mutations';
export * from './admin/types';
export * from './envelope-editor/mutations';
export * from './envelope-editor/types';
export * from './envelope/mutations';
export * from './envelope/types';
export * from './external-2fa/mutations';
export * from './external-2fa/types';
export * from './folder/types';
export * from './organisation/mutations';
export * from './organisation/types';
export * from './recipient-suggestions/types';
export * from './team-analytics/types';
export * from './team-email/mutations';
export * from './team-email/types';
export * from './team/mutations';
export * from './team/types';
export * from './viewer/mutations';
export * from './viewer/types';
export * from './webhook/mutations';
export * from './webhook/types';

export const AREA_TYPES = [
  ...envelopeTypes,
  ...envelopeEditorTypes,
  ...adminTypes,
  ...external2faTypes,
  ...folderTypes,
  ...organisationTypes,
  ...recipientSuggestionsTypes,
  ...teamAnalyticsTypes,
  ...teamEmailTypes,
  ...teamTypes,
  ...viewerTypes,
  ...webhookTypes,
];

export const AREA_MUTATIONS = {
  ...envelopeMutations,
  ...envelopeEditorMutations,
  ...adminMutations,
  ...external2faMutations,
  ...organisationMutations,
  ...teamEmailMutations,
  ...teamMutations,
  ...viewerMutations,
  ...webhookMutations,
};
