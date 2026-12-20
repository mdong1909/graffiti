import type { DataTransformer } from '@trpc/server';
import SuperJSON from 'superjson';
import type { SuperJSONResult } from 'superjson';

export const dataTransformer: DataTransformer = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  serialize: (data: any) => {
    if (data instanceof FormData) {
      return data;
    }

    return SuperJSON.serialize(data);
  },
  deserialize: (data: SuperJSONResult) => {
    return SuperJSON.deserialize<unknown>(data);
  },
};
