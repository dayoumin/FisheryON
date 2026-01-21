import type { Config } from 'drizzle-kit';
import * as dotenv from 'dotenv';
import path from 'path';

// 루트 .env.local 파일 로드
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

export default {
  schema: './app/db/schema.ts',
  out: './drizzle',
  dialect: 'turso',
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
  },
} satisfies Config;
