import 'dotenv/config';
import { defineConfig } from 'vitest/config';

const testDatabase = process.env.TEST_DATABASE_URL;
if (!testDatabase) throw new Error('Set TEST_DATABASE_URL in api/.env (see .env.example)');

process.env.DATABASE_URL = testDatabase;

export default defineConfig({
  test: {
    globals: true,
    env: { DATABASE_URL: testDatabase },
    globalSetup: './test/reset-database.ts',
    include: ['test/**/*.spec.ts'],
  },
});
