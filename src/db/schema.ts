import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

const createdAtOnly = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};

export const householdRoleEnum = pgEnum("household_role", [
  "owner",
  "admin",
  "member",
  "viewer",
]);

export const catSexEnum = pgEnum("cat_sex", ["unknown", "male", "female"]);
export const catStatusEnum = pgEnum("cat_status", [
  "normal",
  "watch",
  "sick",
  "recovering",
  "other",
]);
export const lotStatusEnum = pgEnum("lot_status", ["active", "depleted", "discarded"]);
export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "inbound",
  "consume",
  "adjust",
  "discard",
  "correction",
  "open",
]);
export const preferenceLabelEnum = pgEnum("preference_label", [
  "love",
  "like",
  "neutral",
  "dislike",
  "refuse",
  "unknown",
]);
export const healthEventTypeEnum = pgEnum("health_event_type", [
  "vomit",
  "soft_stool",
  "diarrhea",
  "appetite_loss",
  "medicine",
  "vet_visit",
  "vaccine",
  "deworming",
  "weight",
  "cough",
  "skin",
  "other",
]);
export const healthSeverityEnum = pgEnum("health_severity", ["low", "medium", "high"]);
export const customFieldEntityEnum = pgEnum("custom_field_entity", [
  "cat",
  "item",
  "stock_lot",
  "health_event",
]);
export const customFieldTypeEnum = pgEnum("custom_field_type", [
  "text",
  "number",
  "date",
  "boolean",
  "select",
  "multi_select",
  "rating",
]);
export const shoppingReasonEnum = pgEnum("shopping_reason", [
  "low_stock",
  "out_of_stock",
  "manual",
  "expiring",
  "replacement",
]);
export const shoppingStatusEnum = pgEnum("shopping_status", [
  "needed",
  "added",
  "ordered",
  "received",
  "ignored",
]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "low_stock",
  "expiring",
  "expired",
  "health",
  "system",
]);

export const user = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)],
);

export const verification = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
});

export const households = pgTable("households", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("Asia/Shanghai"),
  expirationWarningDays: integer("expiration_warning_days").notNull().default(30),
  lowStockNotificationEnabled: boolean("low_stock_notification_enabled").notNull().default(true),
  expirationNotificationEnabled: boolean("expiration_notification_enabled").notNull().default(true),
  ...timestamps,
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

export const householdMembers = pgTable(
  "household_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: householdRoleEnum("role").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("household_members_household_user_unique").on(table.householdId, table.userId),
    index("household_members_user_id_idx").on(table.userId),
  ],
);

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    role: householdRoleEnum("role").notNull().default("member"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    usedByUserId: text("used_by_user_id").references(() => user.id),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => user.id),
    ...createdAtOnly,
  },
  (table) => [
    uniqueIndex("invitations_code_unique").on(table.code),
    index("invitations_household_id_idx").on(table.householdId),
  ],
);

export const cats = pgTable(
  "cats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    photoPath: text("photo_path"),
    birthDate: date("birth_date"),
    sex: catSexEnum("sex").default("unknown"),
    neutered: boolean("neutered"),
    weightKg: numeric("weight_kg", { precision: 8, scale: 3 }),
    currentStatus: catStatusEnum("current_status").default("normal"),
    medicalSummary: text("medical_summary"),
    notes: text("notes"),
    customFields: jsonb("custom_fields").$type<Record<string, unknown>>().notNull().default({}),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("cats_household_id_idx").on(table.householdId),
    uniqueIndex("cats_household_id_id_unique").on(table.householdId, table.id),
  ],
);

export const itemCategories = pgTable(
  "item_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon"),
    color: text("color"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    index("item_categories_household_id_idx").on(table.householdId),
    uniqueIndex("item_categories_household_id_id_unique").on(table.householdId, table.id),
    uniqueIndex("item_categories_household_name_unique").on(table.householdId, table.name),
  ],
);

export const storageLocations = pgTable(
  "storage_locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    index("storage_locations_household_id_idx").on(table.householdId),
    uniqueIndex("storage_locations_household_id_id_unique").on(table.householdId, table.id),
    uniqueIndex("storage_locations_household_name_unique").on(table.householdId, table.name),
  ],
);

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => itemCategories.id),
    brand: text("brand"),
    spec: text("spec"),
    defaultUnit: text("default_unit").notNull(),
    defaultLocationId: uuid("default_location_id").references(() => storageLocations.id),
    lowStockThreshold: numeric("low_stock_threshold", { precision: 12, scale: 3 }),
    trackExpiration: boolean("track_expiration").notNull().default(true),
    active: boolean("active").notNull().default(true),
    notes: text("notes"),
    photoPath: text("photo_path"),
    customFields: jsonb("custom_fields").$type<Record<string, unknown>>().notNull().default({}),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("items_household_id_idx").on(table.householdId),
    index("items_category_id_idx").on(table.categoryId),
    uniqueIndex("items_household_id_id_unique").on(table.householdId, table.id),
    foreignKey({
      name: "items_household_category_fk",
      columns: [table.householdId, table.categoryId],
      foreignColumns: [itemCategories.householdId, itemCategories.id],
    }),
    foreignKey({
      name: "items_household_default_location_fk",
      columns: [table.householdId, table.defaultLocationId],
      foreignColumns: [storageLocations.householdId, storageLocations.id],
    }),
  ],
);

export const itemBarcodes = pgTable(
  "item_barcodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    format: text("format").default("UNKNOWN"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("item_barcodes_household_code_unique").on(table.householdId, table.code),
    index("item_barcodes_item_id_idx").on(table.itemId),
    foreignKey({
      name: "item_barcodes_household_item_fk",
      columns: [table.householdId, table.itemId],
      foreignColumns: [items.householdId, items.id],
    }).onDelete("cascade"),
  ],
);

export const stockLots = pgTable(
  "stock_lots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    locationId: uuid("location_id").references(() => storageLocations.id),
    initialQuantity: numeric("initial_quantity", { precision: 12, scale: 3 }).notNull(),
    currentQuantity: numeric("current_quantity", { precision: 12, scale: 3 }).notNull(),
    unit: text("unit").notNull(),
    purchaseDate: date("purchase_date"),
    receivedDate: date("received_date").notNull().defaultNow(),
    expirationDate: date("expiration_date"),
    openedAt: date("opened_at"),
    lotNote: text("lot_note"),
    customFields: jsonb("custom_fields").$type<Record<string, unknown>>().notNull().default({}),
    status: lotStatusEnum("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    index("stock_lots_household_item_idx").on(table.householdId, table.itemId),
    index("stock_lots_expiration_idx").on(table.expirationDate),
    uniqueIndex("stock_lots_household_id_id_unique").on(table.householdId, table.id),
    uniqueIndex("stock_lots_household_item_id_id_unique").on(table.householdId, table.itemId, table.id),
    foreignKey({
      name: "stock_lots_household_item_fk",
      columns: [table.householdId, table.itemId],
      foreignColumns: [items.householdId, items.id],
    }),
    foreignKey({
      name: "stock_lots_household_location_fk",
      columns: [table.householdId, table.locationId],
      foreignColumns: [storageLocations.householdId, storageLocations.id],
    }),
    check("stock_lots_initial_quantity_nonnegative", sql`${table.initialQuantity} >= 0`),
    check("stock_lots_current_quantity_nonnegative", sql`${table.currentQuantity} >= 0`),
  ],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    stockLotId: uuid("stock_lot_id").references(() => stockLots.id),
    type: stockMovementTypeEnum("type").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    unit: text("unit").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    actorUserId: text("actor_user_id")
      .notNull()
      .references(() => user.id),
    catId: uuid("cat_id").references(() => cats.id),
    note: text("note"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...createdAtOnly,
  },
  (table) => [
    index("stock_movements_household_item_idx").on(table.householdId, table.itemId),
    index("stock_movements_lot_idx").on(table.stockLotId),
    uniqueIndex("stock_movements_household_id_id_unique").on(table.householdId, table.id),
    uniqueIndex("stock_movements_household_item_id_id_unique").on(table.householdId, table.itemId, table.id),
    foreignKey({
      name: "stock_movements_household_item_fk",
      columns: [table.householdId, table.itemId],
      foreignColumns: [items.householdId, items.id],
    }),
    foreignKey({
      name: "stock_movements_household_item_lot_fk",
      columns: [table.householdId, table.itemId, table.stockLotId],
      foreignColumns: [stockLots.householdId, stockLots.itemId, stockLots.id],
    }),
    foreignKey({
      name: "stock_movements_household_cat_fk",
      columns: [table.householdId, table.catId],
      foreignColumns: [cats.householdId, cats.id],
    }),
    check("stock_movements_quantity_positive", sql`${table.quantity} > 0`),
  ],
);

export const catItemPreferences = pgTable(
  "cat_item_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    catId: uuid("cat_id")
      .notNull()
      .references(() => cats.id),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    rating: integer("rating"),
    preferenceLabel: preferenceLabelEnum("preference_label").default("unknown"),
    reactionTags: jsonb("reaction_tags").$type<string[]>().notNull().default([]),
    suspectedProblem: boolean("suspected_problem").notNull().default(false),
    notes: text("notes"),
    lastObservedAt: date("last_observed_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("cat_item_preferences_household_cat_item_unique").on(
      table.householdId,
      table.catId,
      table.itemId,
    ),
    foreignKey({
      name: "cat_item_preferences_household_cat_fk",
      columns: [table.householdId, table.catId],
      foreignColumns: [cats.householdId, cats.id],
    }),
    foreignKey({
      name: "cat_item_preferences_household_item_fk",
      columns: [table.householdId, table.itemId],
      foreignColumns: [items.householdId, items.id],
    }),
    check(
      "cat_item_preferences_rating_range",
      sql`${table.rating} is null or (${table.rating} >= 1 and ${table.rating} <= 5)`,
    ),
  ],
);

export const healthEvents = pgTable(
  "health_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    catId: uuid("cat_id")
      .notNull()
      .references(() => cats.id),
    eventType: healthEventTypeEnum("event_type").notNull(),
    severity: healthSeverityEnum("severity"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    relatedItemId: uuid("related_item_id").references(() => items.id),
    relatedStockMovementId: uuid("related_stock_movement_id").references(() => stockMovements.id),
    title: text("title").notNull(),
    description: text("description").notNull(),
    treatment: text("treatment"),
    vetVisited: boolean("vet_visited").notNull().default(false),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    customFields: jsonb("custom_fields").$type<Record<string, unknown>>().notNull().default({}),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => user.id),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("health_events_household_cat_idx").on(table.householdId, table.catId),
    index("health_events_related_item_idx").on(table.relatedItemId),
    foreignKey({
      name: "health_events_household_cat_fk",
      columns: [table.householdId, table.catId],
      foreignColumns: [cats.householdId, cats.id],
    }),
    foreignKey({
      name: "health_events_household_related_item_fk",
      columns: [table.householdId, table.relatedItemId],
      foreignColumns: [items.householdId, items.id],
    }),
    foreignKey({
      name: "health_events_household_related_movement_fk",
      columns: [table.householdId, table.relatedStockMovementId],
      foreignColumns: [stockMovements.householdId, stockMovements.id],
    }),
  ],
);

export const customFieldDefinitions = pgTable(
  "custom_field_definitions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    entityType: customFieldEntityEnum("entity_type").notNull(),
    key: text("key").notNull(),
    label: text("label").notNull(),
    fieldType: customFieldTypeEnum("field_type").notNull(),
    options: jsonb("options").$type<Record<string, unknown> | null>(),
    required: boolean("required").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("custom_field_definitions_household_entity_key_unique").on(
      table.householdId,
      table.entityType,
      table.key,
    ),
  ],
);

export const shoppingListItems = pgTable(
  "shopping_list_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id),
    desiredQuantity: numeric("desired_quantity", { precision: 12, scale: 3 }),
    unit: text("unit"),
    reason: shoppingReasonEnum("reason").notNull(),
    status: shoppingStatusEnum("status").notNull().default("needed"),
    note: text("note"),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => user.id),
    ...timestamps,
  },
  (table) => [
    index("shopping_list_items_household_status_idx").on(table.householdId, table.status),
    foreignKey({
      name: "shopping_list_items_household_item_fk",
      columns: [table.householdId, table.itemId],
      foreignColumns: [items.householdId, items.id],
    }),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id),
    type: notificationTypeEnum("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    relatedEntityType: text("related_entity_type"),
    relatedEntityId: text("related_entity_id"),
    readAt: timestamp("read_at", { withTimezone: true }),
    ...createdAtOnly,
  },
  (table) => [
    index("notifications_household_user_read_idx").on(table.householdId, table.userId, table.readAt),
  ],
);

export const schema = {
  user,
  session,
  account,
  verification,
  households,
  householdMembers,
  invitations,
  cats,
  itemCategories,
  storageLocations,
  items,
  itemBarcodes,
  stockLots,
  stockMovements,
  catItemPreferences,
  healthEvents,
  customFieldDefinitions,
  shoppingListItems,
  notifications,
};

export type User = typeof user.$inferSelect;
export type Household = typeof households.$inferSelect;
export type HouseholdMember = typeof householdMembers.$inferSelect;
export type Cat = typeof cats.$inferSelect;
export type Item = typeof items.$inferSelect;
export type StockLot = typeof stockLots.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
