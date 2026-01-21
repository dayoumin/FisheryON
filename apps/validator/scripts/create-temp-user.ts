/**
 * 임시 테스트 사용자 생성
 */

import { createClient } from '@libsql/client';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

async function createTempUser() {
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
  });

  try {
    console.log('[Create Temp User] Creating temp-user-001...\n');

    await client.execute({
      sql: `INSERT OR IGNORE INTO users (id, email, display_name, created_at, updated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      args: ['temp-user-001', 'temp@fishery-on.local', '테스트 사용자'],
    });

    console.log('✅ Temp user created successfully!');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  } finally {
    client.close();
  }
}

createTempUser();
