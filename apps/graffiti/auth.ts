import { defineAuth } from 'void/auth';

// User IDs stay integers (plan X10): thousands of call sites type `userId: number`. P2-C adds the
// providers and plugins.
export default defineAuth(({ defaults }) => ({
  ...defaults,
  advanced: {
    ...defaults.advanced,
    database: {
      ...defaults.advanced?.database,
      generateId: 'serial',
    },
  },
}));
