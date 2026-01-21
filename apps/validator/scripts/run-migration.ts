/**
 * Run latest Drizzle migration
 */

import { migrate } from 'drizzle-orm/libsql/migrator';
import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function main() {
  console.log('🔄 Running migration...\n');

  if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
    throw new Error('Missing Turso credentials');
  }

  const client = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  const db = drizzle(client);

  try {
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('✅ Migration completed successfully\n');
  } catch (error) {
    // If table already exists, that's okay
    if (error instanceof Error && error.message.includes('already exists')) {
      console.log('⚠️  Table already exists, skipping migration\n');
    } else {
      throw error;
    }
  }
}

main().catch(console.error);
