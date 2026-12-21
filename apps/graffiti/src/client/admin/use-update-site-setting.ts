import type { TSiteSettingSchema } from '@graffiti/lib/server-only/site-settings/schema';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '../fate/unwrap-mutation';
import { AdminResultView } from './users-views';

/**
 * Saves one site setting (the banner, the email blocklist). The site settings page reads them in its loader, so
 * refresh the page afterwards.
 */
export const useUpdateSiteSetting = () => {
  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);

  const updateSiteSetting = async (input: TSiteSettingSchema) => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.siteSetting.update({
          input,
          view: AdminResultView,
        }),
      );
    } finally {
      setIsPending(false);
    }
  };

  return {
    updateSiteSetting,
    isPending,
  };
};
