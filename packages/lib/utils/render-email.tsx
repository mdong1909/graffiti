import type { RenderOptions } from '@documenso/email/render';
import { render } from '@documenso/email/render';

import { logger } from './logger';

export const renderEmail = async (component: React.ReactElement, options?: RenderOptions) => {
  try {
    return await render(component, options);
  } catch (error) {
    logger.error(error);
    throw new Error('Failed to render email', { cause: error });
  }
};
