// Every area's fate types and mutations. fate's client generator runs `server.ts` in Node, where
// `import.meta.glob` does not exist, so an area is listed here by hand; `areas.test.ts` fails until it is.
import { organisationMutations } from './organisation/mutations';
import organisationTypes from './organisation/types';
import teamTypes from './team/types';
import { viewerMutations } from './viewer/mutations';
import viewerTypes from './viewer/types';
import { webhookMutations } from './webhook/mutations';
import webhookTypes from './webhook/types';

export * from './organisation/mutations';
export * from './organisation/types';
export * from './team/types';
export * from './viewer/mutations';
export * from './viewer/types';
export * from './webhook/mutations';
export * from './webhook/types';

export const AREA_TYPES = [...organisationTypes, ...teamTypes, ...viewerTypes, ...webhookTypes];

export const AREA_MUTATIONS = {
  ...organisationMutations,
  ...viewerMutations,
  ...webhookMutations,
};
