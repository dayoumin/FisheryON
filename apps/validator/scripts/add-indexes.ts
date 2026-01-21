/**
 * DB 인덱스 추가 스크립트
 * 기존 테이블에 인덱스만 추가
 */

import { createClient } from '@libsql/client';
import * as dotenv from 'dotenv';
import path from 'path';

// 루트 .env.local 로드
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

async function addIndexes() {
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
  });

  console.log('[Add Indexes] Starting...\n');

  try {
    // keywords 테이블 인덱스
    console.log('[1/5] Adding keywords_user_id_idx...');
    await client.execute(`
      CREATE INDEX IF NOT EXISTS keywords_user_id_idx
      ON keywords (user_id)
    `);

    console.log('[2/5] Adding keywords_user_keyword_idx (unique)...');
    await client.execute(`
      CREATE UNIQUE INDEX IF NOT EXISTS keywords_user_keyword_idx
      ON keywords (user_id, keyword)
    `);

    // trends 테이블 인덱스
    console.log('[3/5] Adding trends_source_idx...');
    await client.execute(`
      CREATE INDEX IF NOT EXISTS trends_source_idx
      ON trends (source)
    `);

    console.log('[4/5] Adding trends_pub_year_idx...');
    await client.execute(`
      CREATE INDEX IF NOT EXISTS trends_pub_year_idx
      ON trends (publication_year)
    `);

    console.log('[5/5] Adding trends_collected_at_idx...');
    await client.execute(`
      CREATE INDEX IF NOT EXISTS trends_collected_at_idx
      ON trends (collected_at)
    `);

    console.log('\n✅ All indexes added successfully!');
  } catch (error) {
    console.error('\n❌ Error adding indexes:', error);
    process.exit(1);
  } finally {
    client.close();
  }
}

addIndexes();
