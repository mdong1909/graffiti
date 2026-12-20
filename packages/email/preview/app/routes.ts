import { index, route } from '@react-router/dev/routes';
import type { RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('api/render', 'routes/api.render.tsx'),
  route(':slug', 'routes/$slug.tsx'),
] satisfies RouteConfig;
