import { defineHead, defineHandler } from 'void';
import type { InferProps } from 'void';

import { organisationSettingsRequest } from '../../../../../../src/client/organisation/views';
import { loadFatePage } from '../../../../../../src/server/fate/page-reads';
import { requireOrganisation } from '../../../../../../src/server/organisation-access';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Document Preferences' }));

export const loader = defineHandler(async (c) => {
  const { organisation } = await requireOrganisation(c, { requiresManage: true });

  const page = await loadFatePage(c, (fate) => fate.request(organisationSettingsRequest(organisation.url)));

  return {
    ...page,
    orgUrl: organisation.url,
  };
});
