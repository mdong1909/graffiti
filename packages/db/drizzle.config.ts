import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  dbCredentials: {
    url: process.env.NEXT_PRIVATE_DATABASE_URL ?? '',
  },
});
