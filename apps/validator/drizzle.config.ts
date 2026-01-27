import type { Config } from 'drizzle-kit';
import * as dotenv from 'dotenv';
import path from 'path';

// 루트 .env.local 파일 로드
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

// 환경 변수 검증
const TURSO_DATABASE_URL = process.env.TURSO_DATABASE_URL;
const TURSO_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;

if (!TURSO_DATABASE_URL) {
  throw new Error('TURSO_DATABASE_URL 환경 변수가 설정되지 않았습니다.');
}
if (!TURSO_AUTH_TOKEN) {
  throw new Error('TURSO_AUTH_TOKEN 환경 변수가 설정되지 않았습니다.');
}

export default {
  schema: './app/db/schema.ts',
  out: './drizzle',
  dialect: 'turso',
  dbCredentials: {
    url: TURSO_DATABASE_URL,
    authToken: TURSO_AUTH_TOKEN,
  },
} satisfies Config;
