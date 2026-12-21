import { dataView } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import { requireViewer } from '../context';
import { fateType } from '../define';

export type ViewerRecord = {
  id: number;
  name: string;
  email: string;
};

export const viewerDataView = dataView<ViewerRecord>('Viewer')({
  id: true,
  name: true,
  email: true,
});

export type Viewer = Entity<typeof viewerDataView, 'Viewer'>;

/**
 * The signed-in user, and nobody else: other ids load nothing.
 */
export const viewerType = fateType<ViewerRecord>({
  view: viewerDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    if (!ids.includes(String(viewer.id))) {
      return [];
    }

    return [
      {
        id: viewer.id,
        name: viewer.name,
        email: viewer.email,
      },
    ];
  },
  root: {
    name: 'viewer',
    id: (ctx) => String(requireViewer(ctx).id),
  },
});

export default [viewerType];
