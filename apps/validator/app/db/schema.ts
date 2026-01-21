/**
 * Drizzle ORM 스키마 정의
 * Phase 1: 개인 사용자 기능 (organizations 제외)
 */

import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/**
 * Users 테이블
 * Supabase Auth와 연동
 */
export const users = sqliteTable('users', {
  id: text('id').primaryKey(), // Supabase Auth user.id
  email: text('email').notNull().unique(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Keywords 테이블
 * 개인 사용자의 관심 키워드
 */
export const keywords = sqliteTable(
  'keywords',
  {
    id: text('id').primaryKey(), // UUID
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    keyword: text('keyword').notNull(),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    // userId 인덱스 (WHERE userId = ? 쿼리 최적화)
    userIdIdx: index('keywords_user_id_idx').on(table.userId),
    // userId + keyword 복합 unique 인덱스 (중복 방지)
    userKeywordIdx: uniqueIndex('keywords_user_keyword_idx').on(
      table.userId,
      table.keyword
    ),
  })
);

/**
 * Trends 테이블
 * 수집된 연구 동향 데이터
 */
export const trends = sqliteTable(
  'trends',
  {
    id: text('id').primaryKey(), // OpenAlex ID or generated UUID
    type: text('type').notNull(), // 'paper' | 'preprint' | 'dataset' | 'news'
    source: text('source').notNull(), // 'OpenAlex' | 'ArXiv' | etc.

    // 기본 정보
    title: text('title').notNull(),
    description: text('description'),
    abstract: text('abstract'),
    url: text('url').notNull(),
    doi: text('doi'),

    // 저자 (JSON array)
    authors: text('authors').notNull(), // JSON.stringify(['author1', 'author2'])

    // 출판 정보
    journal: text('journal'),
    publisher: text('publisher'),
    publicationDate: text('publication_date').notNull(),
    publicationYear: integer('publication_year').notNull(),

    // 메트릭
    citationCount: integer('citation_count'),

    // 매칭 키워드 (JSON array)
    matchedKeywords: text('matched_keywords').notNull(), // JSON.stringify(['keyword1'])

    // 메타데이터 (JSON object)
    metadata: text('metadata'), // JSON.stringify({...})

    // 시스템
    collectedAt: text('collected_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    // source 인덱스 (소스별 필터링)
    sourceIdx: index('trends_source_idx').on(table.source),
    // publicationYear 인덱스 (연도별 필터링)
    pubYearIdx: index('trends_pub_year_idx').on(table.publicationYear),
    // collectedAt 인덱스 (시간순 정렬)
    collectedAtIdx: index('trends_collected_at_idx').on(table.collectedAt),
  })
);

/**
 * UserTrends 테이블
 * 사용자와 트렌드 간의 관계 (읽음/저장 상태)
 */
export const userTrends = sqliteTable('user_trends', {
  id: text('id').primaryKey(), // UUID
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  trendId: text('trend_id')
    .notNull()
    .references(() => trends.id, { onDelete: 'cascade' }),

  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  isSaved: integer('is_saved', { mode: 'boolean' }).notNull().default(false),

  readAt: text('read_at'),
  savedAt: text('saved_at'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Notifications 테이블
 * 앱 내 알림
 */
export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(), // UUID
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),

  type: text('type').notNull(), // 'new_trends' | 'weekly_brief'
  title: text('title').notNull(),
  content: text('content').notNull(),

  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  readAt: text('read_at'),

  createdAt: text('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// Type exports
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Keyword = typeof keywords.$inferSelect;
export type NewKeyword = typeof keywords.$inferInsert;

export type Trend = typeof trends.$inferSelect;
export type NewTrend = typeof trends.$inferInsert;

export type UserTrend = typeof userTrends.$inferSelect;
export type NewUserTrend = typeof userTrends.$inferInsert;

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
