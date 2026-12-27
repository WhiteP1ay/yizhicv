import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const identityProviders = ["github", "google", "phone"] as const;

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().default(""),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const identities = pgTable(
  "identities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: identityProviders }).notNull(),
    providerUserId: text("provider_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique().on(table.provider, table.providerUserId),
    index().on(table.userId),
    check(
      "identities_provider_check",
      sql`${table.provider} in ('github', 'google', 'phone')`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index().on(table.userId), index().on(table.expiresAt)],
);

export const userImageStatuses = ["pending", "ready"] as const;

export const userImages = pgTable(
  "user_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    objectKey: text("object_key").notNull().unique(),
    byteSize: integer("byte_size").notNull(),
    contentType: text("content_type").notNull(),
    name: text("name").notNull().default(""),
    status: text("status", { enum: userImageStatuses }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index().on(table.userId),
    check(
      "user_images_status_check",
      sql`${table.status} in ('pending', 'ready')`,
    ),
  ],
);

export const aiLedgerKinds = ["grant", "debit", "topup"] as const;
export const aiTopupOrderStatuses = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;

/**
 * 账户可用余额，单位是 pico-CNY（1 元 = 1e12）。
 * 这是扣掉未结算预扣之后还能再花的数。欢迎额度不是布尔开关，
 * 而是账本里每个账号唯一的一条 grant；付费充值写入 kind = topup。
 */
export const aiAccounts = pgTable(
  "ai_accounts",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    balancePicoCny: bigint("balance_pico_cny", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("ai_accounts_balance_nonnegative", sql`${table.balancePicoCny} >= 0`),
  ],
);

/**
 * 余额流水。kind = grant 是一次性开通额度，debit 是直接使用扣费，
 * topup 用于付费充值。同一账号的 idempotency_key 唯一。
 */
export const aiLedger = pgTable(
  "ai_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: aiLedgerKinds }).notNull(),
    amountPicoCny: bigint("amount_pico_cny", { mode: "bigint" }).notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique().on(table.userId, table.idempotencyKey),
    index().on(table.userId),
    check(
      "ai_ledger_kind_check",
      sql`${table.kind} in ('grant', 'debit', 'topup')`,
    ),
  ],
);

/** 进行中的直接使用预扣。崩溃超过五分钟后由下一笔请求退回可用余额。 */
export const aiHolds = pgTable(
  "ai_holds",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountPicoCny: bigint("amount_pico_cny", { mode: "bigint" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index().on(table.userId),
    check("ai_holds_amount_positive", sql`${table.amountPicoCny} > 0`),
  ],
);

/** AI 额度充值订单（本地订单真源，Webhook 回调入账一律以本表金额为准） */
export const aiTopupOrders = pgTable(
  "ai_topup_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    packId: text("pack_id").notNull(),
    provider: text("provider").notNull().default("waffo"),
    providerOrderId: text("provider_order_id").unique(),
    currency: text("currency").notNull().default("CNY"),
    payAmountMinor: integer("pay_amount_minor").notNull(),
    amountPicoCny: bigint("amount_pico_cny", { mode: "bigint" }).notNull(),
    status: text("status", { enum: aiTopupOrderStatuses })
      .notNull()
      .default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (table) => [
    index().on(table.userId, table.createdAt),
    check(
      "ai_topup_orders_status_check",
      sql`${table.status} in ('pending', 'paid', 'failed', 'refunded')`,
    ),
    check(
      "ai_topup_orders_amount_positive",
      sql`${table.payAmountMinor} > 0 and ${table.amountPicoCny} > 0`,
    ),
  ],
);

/** Waffo Webhook 幂等去重表：按 (storeId, mode, eventType, eventId) 唯一约束并与业务变更同事务提交 */
export const waffoWebhookEvents = pgTable(
  "waffo_webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: text("store_id").notNull(),
    mode: text("mode").notNull(),
    eventType: text("event_type").notNull(),
    eventId: text("event_id").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique().on(table.storeId, table.mode, table.eventType, table.eventId),
  ],
);

/**
 * 登录用户上传到平台 DeepSeek 文件空间的归属记录：
 * 1. 聊天引用 file_id 前强制校验归属，阻断跨用户 IDOR；
 * 2. 统计滚动 24 小时上传次数与体积配额，防止零余额刷量。
 */
export const aiFiles = pgTable(
  "ai_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    providerFileId: text("provider_file_id").notNull().unique(),
    filename: text("filename").notNull(),
    byteSize: integer("byte_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index().on(table.userId, table.createdAt)],
);

/** 登录用户的 AI 对话（须会话有效）。 */
export const aiThreads = pgTable(
  "ai_threads",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    messages: jsonb("messages").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [index().on(table.userId, table.updatedAt)],
);

/** 登录用户的简历文档（须会话有效）。preview 缓存首页净化后的缩略图，避免列表页拉取百 MB 全量 document。 */
export const resumes = pgTable(
  "resumes",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    document: jsonb("document").notNull(),
    preview: jsonb("preview"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [index().on(table.userId, table.updatedAt)],
);

/** 公开分享的简历快照（脱敏版在落库前即已完成真实替换，不保存原始敏感文本与头像地址）。 */
export const resumeShares = pgTable(
  "resume_shares",
  {
    id: text("id").primaryKey(),
    resumeId: uuid("resume_id")
      .notNull()
      .references(() => resumes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    redacted: boolean("redacted").notNull().default(false),
    snapshot: jsonb("snapshot").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index().on(table.resumeId), index().on(table.userId)],
);

export const usersRelations = relations(users, ({ many, one }) => ({
  identities: many(identities),
  sessions: many(sessions),
  aiAccount: one(aiAccounts, {
    fields: [users.id],
    references: [aiAccounts.userId],
  }),
  aiLedger: many(aiLedger),
  aiHolds: many(aiHolds),
  aiFiles: many(aiFiles),
}));

export const identitiesRelations = relations(identities, ({ one }) => ({
  user: one(users, {
    fields: [identities.userId],
    references: [users.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const aiAccountsRelations = relations(aiAccounts, ({ one, many }) => ({
  user: one(users, {
    fields: [aiAccounts.userId],
    references: [users.id],
  }),
  ledger: many(aiLedger),
  holds: many(aiHolds),
}));

export const aiLedgerRelations = relations(aiLedger, ({ one }) => ({
  user: one(users, {
    fields: [aiLedger.userId],
    references: [users.id],
  }),
  account: one(aiAccounts, {
    fields: [aiLedger.userId],
    references: [aiAccounts.userId],
  }),
}));

export const aiFilesRelations = relations(aiFiles, ({ one }) => ({
  user: one(users, {
    fields: [aiFiles.userId],
    references: [users.id],
  }),
}));

export const aiThreadsRelations = relations(aiThreads, ({ one }) => ({
  user: one(users, {
    fields: [aiThreads.userId],
    references: [users.id],
  }),
}));

export const resumesRelations = relations(resumes, ({ one, many }) => ({
  user: one(users, {
    fields: [resumes.userId],
    references: [users.id],
  }),
  shares: many(resumeShares),
}));

export const resumeSharesRelations = relations(resumeShares, ({ one }) => ({
  resume: one(resumes, {
    fields: [resumeShares.resumeId],
    references: [resumes.id],
  }),
  user: one(users, {
    fields: [resumeShares.userId],
    references: [users.id],
  }),
}));

export const aiHoldsRelations = relations(aiHolds, ({ one }) => ({
  user: one(users, {
    fields: [aiHolds.userId],
    references: [users.id],
  }),
  account: one(aiAccounts, {
    fields: [aiHolds.userId],
    references: [aiAccounts.userId],
  }),
}));

export const aiTopupOrdersRelations = relations(aiTopupOrders, ({ one }) => ({
  user: one(users, {
    fields: [aiTopupOrders.userId],
    references: [users.id],
  }),
}));

export type User = typeof users.$inferSelect;
export type Identity = typeof identities.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type UserImage = typeof userImages.$inferSelect;
export type AiFile = typeof aiFiles.$inferSelect;
export type AiTopupOrder = typeof aiTopupOrders.$inferSelect;
