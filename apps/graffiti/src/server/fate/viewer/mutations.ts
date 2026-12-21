import { deleteUser } from '@graffiti/lib/server-only/user/delete-user';
import { updateProfile } from '@graffiti/lib/server-only/user/update-profile';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { z } from 'zod';

import { readRecord, viewerMutation } from '../define';
import { viewerDataView } from './types';

export const ZUpdateProfileInputSchema = z.object({
  name: ZNameSchema,
  signature: z.string(),
});

export const viewerMutations = {
  'viewer.updateProfile': viewerMutation({
    type: 'Viewer',
    input: ZUpdateProfileInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { name, signature } = input;

      await updateProfile({
        userId: viewer.id,
        name,
        signature,
        requestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        viewerDataView,
        {
          id: viewer.id,
          name,
          email: viewer.email,
          authMethods: [],
          organisationSession: '[]',
        },
        selection,
      );
    },
  }),

  'viewer.delete': viewerMutation({
    type: 'Viewer',
    input: z.object({}),
    resolve: async ({ ctx, viewer, selection }) => {
      await deleteUser({
        id: viewer.id,
      });

      return await readRecord(
        ctx,
        viewerDataView,
        {
          id: viewer.id,
          name: viewer.name,
          email: viewer.email,
          authMethods: [],
          organisationSession: '[]',
        },
        selection,
      );
    },
  }),
};
