/**
 * Check if email_subscriptions table exists
 */

import { createClient } from '@libsql/client';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function main() {
  if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
    throw new Error('Missing Turso credentials');
  }

  const client = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  const result = await client.execute(
    'SELECT name FROM sqlite_master WHERE type="table" AND name="email_subscriptions"'
  );

  const exists = result.rows.length > 0;
  console.log(`email_subscriptions table exists: ${exists}`);

  if (!exists) {
    console.log('\n🔄 Creating table manually...');

    await client.execute(`
      CREATE TABLE email_subscriptions (
        id text PRIMARY KEY NOT NULL,
        user_id text NOT NULL,
        email text NOT NULL,
        frequency text DEFAULT 'weekly' NOT NULL,
        enabled integer DEFAULT true NOT NULL,
        custom_keywords text,
        last_sent_at text,
        created_at text DEFAULT CURRENT_TIMESTAMP NOT NULL,
        updated_at text DEFAULT CURRENT_TIMESTAMP NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE no action ON DELETE cascade
      )
    `);

    await client.execute('CREATE INDEX email_subs_user_id_idx ON email_subscriptions (user_id)');
    await client.execute('CREATE UNIQUE INDEX email_subs_email_idx ON email_subscriptions (email)');

    console.log('✅ Table created successfully\n');
  }
}

main().catch(console.error);
