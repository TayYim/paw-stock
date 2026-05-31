CREATE TYPE "public"."cat_sex" AS ENUM('unknown', 'male', 'female');--> statement-breakpoint
CREATE TYPE "public"."cat_status" AS ENUM('normal', 'watch', 'sick', 'recovering', 'other');--> statement-breakpoint
CREATE TYPE "public"."custom_field_entity" AS ENUM('cat', 'item', 'stock_lot', 'health_event');--> statement-breakpoint
CREATE TYPE "public"."custom_field_type" AS ENUM('text', 'number', 'date', 'boolean', 'select', 'multi_select', 'rating');--> statement-breakpoint
CREATE TYPE "public"."health_event_type" AS ENUM('vomit', 'soft_stool', 'diarrhea', 'appetite_loss', 'medicine', 'vet_visit', 'vaccine', 'deworming', 'weight', 'cough', 'skin', 'other');--> statement-breakpoint
CREATE TYPE "public"."health_severity" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."household_role" AS ENUM('owner', 'admin', 'member', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."lot_status" AS ENUM('active', 'depleted', 'discarded');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('low_stock', 'expiring', 'expired', 'health', 'system');--> statement-breakpoint
CREATE TYPE "public"."preference_label" AS ENUM('love', 'like', 'neutral', 'dislike', 'refuse', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."shopping_reason" AS ENUM('low_stock', 'out_of_stock', 'manual', 'expiring', 'replacement');--> statement-breakpoint
CREATE TYPE "public"."shopping_status" AS ENUM('needed', 'added', 'ordered', 'received', 'ignored');--> statement-breakpoint
CREATE TYPE "public"."stock_movement_type" AS ENUM('inbound', 'consume', 'adjust', 'discard', 'correction', 'open');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cat_item_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"cat_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"rating" integer,
	"preference_label" "preference_label" DEFAULT 'unknown',
	"reaction_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"suspected_problem" boolean DEFAULT false NOT NULL,
	"notes" text,
	"last_observed_at" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cat_item_preferences_rating_range" CHECK ("cat_item_preferences"."rating" is null or ("cat_item_preferences"."rating" >= 1 and "cat_item_preferences"."rating" <= 5))
);
--> statement-breakpoint
CREATE TABLE "cats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"photo_path" text,
	"birth_date" date,
	"sex" "cat_sex" DEFAULT 'unknown',
	"neutered" boolean,
	"weight_kg" numeric(8, 3),
	"current_status" "cat_status" DEFAULT 'normal',
	"medical_summary" text,
	"notes" text,
	"custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "custom_field_definitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"entity_type" "custom_field_entity" NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"field_type" "custom_field_type" NOT NULL,
	"options" jsonb,
	"required" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "health_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"cat_id" uuid NOT NULL,
	"event_type" "health_event_type" NOT NULL,
	"severity" "health_severity",
	"occurred_at" timestamp with time zone NOT NULL,
	"related_item_id" uuid,
	"related_stock_movement_id" uuid,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"treatment" text,
	"vet_visited" boolean DEFAULT false NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "household_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" "household_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "households" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"timezone" text DEFAULT 'Asia/Tokyo' NOT NULL,
	"expiration_warning_days" integer DEFAULT 30 NOT NULL,
	"low_stock_notification_enabled" boolean DEFAULT true NOT NULL,
	"expiration_notification_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"code" text NOT NULL,
	"role" "household_role" DEFAULT 'member' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"used_by_user_id" text,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_barcodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"code" text NOT NULL,
	"format" text DEFAULT 'UNKNOWN',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"category_id" uuid NOT NULL,
	"brand" text,
	"spec" text,
	"default_unit" text NOT NULL,
	"default_location_id" uuid,
	"low_stock_threshold" numeric(12, 3),
	"track_expiration" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"notes" text,
	"photo_path" text,
	"custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"user_id" text,
	"type" "notification_type" NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"related_entity_type" text,
	"related_entity_id" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "shopping_list_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"desired_quantity" numeric(12, 3),
	"unit" text,
	"reason" "shopping_reason" NOT NULL,
	"status" "shopping_status" DEFAULT 'needed' NOT NULL,
	"note" text,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_lots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"location_id" uuid,
	"initial_quantity" numeric(12, 3) NOT NULL,
	"current_quantity" numeric(12, 3) NOT NULL,
	"unit" text NOT NULL,
	"purchase_date" date,
	"received_date" date DEFAULT now() NOT NULL,
	"expiration_date" date,
	"opened_at" date,
	"lot_note" text,
	"custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "lot_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_lots_initial_quantity_nonnegative" CHECK ("stock_lots"."initial_quantity" >= 0),
	CONSTRAINT "stock_lots_current_quantity_nonnegative" CHECK ("stock_lots"."current_quantity" >= 0)
);
--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"stock_lot_id" uuid,
	"type" "stock_movement_type" NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"unit" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_user_id" text NOT NULL,
	"cat_id" uuid,
	"note" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_movements_quantity_positive" CHECK ("stock_movements"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "storage_locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "cats_household_id_id_unique" ON "cats" USING btree ("household_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "item_categories_household_id_id_unique" ON "item_categories" USING btree ("household_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "storage_locations_household_id_id_unique" ON "storage_locations" USING btree ("household_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "items_household_id_id_unique" ON "items" USING btree ("household_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_lots_household_id_id_unique" ON "stock_lots" USING btree ("household_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_lots_household_item_id_id_unique" ON "stock_lots" USING btree ("household_id","item_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_movements_household_id_id_unique" ON "stock_movements" USING btree ("household_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_movements_household_item_id_id_unique" ON "stock_movements" USING btree ("household_id","item_id","id");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_item_preferences" ADD CONSTRAINT "cat_item_preferences_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_item_preferences" ADD CONSTRAINT "cat_item_preferences_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "public"."cats"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_item_preferences" ADD CONSTRAINT "cat_item_preferences_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_item_preferences" ADD CONSTRAINT "cat_item_preferences_household_cat_fk" FOREIGN KEY ("household_id","cat_id") REFERENCES "public"."cats"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cat_item_preferences" ADD CONSTRAINT "cat_item_preferences_household_item_fk" FOREIGN KEY ("household_id","item_id") REFERENCES "public"."items"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cats" ADD CONSTRAINT "cats_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_field_definitions" ADD CONSTRAINT "custom_field_definitions_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "public"."cats"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_related_item_id_items_id_fk" FOREIGN KEY ("related_item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_related_stock_movement_id_stock_movements_id_fk" FOREIGN KEY ("related_stock_movement_id") REFERENCES "public"."stock_movements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_household_cat_fk" FOREIGN KEY ("household_id","cat_id") REFERENCES "public"."cats"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_household_related_item_fk" FOREIGN KEY ("household_id","related_item_id") REFERENCES "public"."items"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_events" ADD CONSTRAINT "health_events_household_related_movement_fk" FOREIGN KEY ("household_id","related_stock_movement_id") REFERENCES "public"."stock_movements"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_members" ADD CONSTRAINT "household_members_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_members" ADD CONSTRAINT "household_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_used_by_user_id_users_id_fk" FOREIGN KEY ("used_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_barcodes" ADD CONSTRAINT "item_barcodes_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_barcodes" ADD CONSTRAINT "item_barcodes_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_barcodes" ADD CONSTRAINT "item_barcodes_household_item_fk" FOREIGN KEY ("household_id","item_id") REFERENCES "public"."items"("household_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_categories" ADD CONSTRAINT "item_categories_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_category_id_item_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."item_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_default_location_id_storage_locations_id_fk" FOREIGN KEY ("default_location_id") REFERENCES "public"."storage_locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_household_category_fk" FOREIGN KEY ("household_id","category_id") REFERENCES "public"."item_categories"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_household_default_location_fk" FOREIGN KEY ("household_id","default_location_id") REFERENCES "public"."storage_locations"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_household_item_fk" FOREIGN KEY ("household_id","item_id") REFERENCES "public"."items"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_location_id_storage_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."storage_locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_household_item_fk" FOREIGN KEY ("household_id","item_id") REFERENCES "public"."items"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_lots" ADD CONSTRAINT "stock_lots_household_location_fk" FOREIGN KEY ("household_id","location_id") REFERENCES "public"."storage_locations"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_stock_lot_id_stock_lots_id_fk" FOREIGN KEY ("stock_lot_id") REFERENCES "public"."stock_lots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_cat_id_cats_id_fk" FOREIGN KEY ("cat_id") REFERENCES "public"."cats"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_household_item_fk" FOREIGN KEY ("household_id","item_id") REFERENCES "public"."items"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_household_item_lot_fk" FOREIGN KEY ("household_id","item_id","stock_lot_id") REFERENCES "public"."stock_lots"("household_id","item_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_household_cat_fk" FOREIGN KEY ("household_id","cat_id") REFERENCES "public"."cats"("household_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_locations" ADD CONSTRAINT "storage_locations_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_id_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cat_item_preferences_household_cat_item_unique" ON "cat_item_preferences" USING btree ("household_id","cat_id","item_id");--> statement-breakpoint
CREATE INDEX "cats_household_id_idx" ON "cats" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "custom_field_definitions_household_entity_key_unique" ON "custom_field_definitions" USING btree ("household_id","entity_type","key");--> statement-breakpoint
CREATE INDEX "health_events_household_cat_idx" ON "health_events" USING btree ("household_id","cat_id");--> statement-breakpoint
CREATE INDEX "health_events_related_item_idx" ON "health_events" USING btree ("related_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "household_members_household_user_unique" ON "household_members" USING btree ("household_id","user_id");--> statement-breakpoint
CREATE INDEX "household_members_user_id_idx" ON "household_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invitations_code_unique" ON "invitations" USING btree ("code");--> statement-breakpoint
CREATE INDEX "invitations_household_id_idx" ON "invitations" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "item_barcodes_household_code_unique" ON "item_barcodes" USING btree ("household_id","code");--> statement-breakpoint
CREATE INDEX "item_barcodes_item_id_idx" ON "item_barcodes" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "item_categories_household_id_idx" ON "item_categories" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "item_categories_household_name_unique" ON "item_categories" USING btree ("household_id","name");--> statement-breakpoint
CREATE INDEX "items_household_id_idx" ON "items" USING btree ("household_id");--> statement-breakpoint
CREATE INDEX "items_category_id_idx" ON "items" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "notifications_household_user_read_idx" ON "notifications" USING btree ("household_id","user_id","read_at");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "shopping_list_items_household_status_idx" ON "shopping_list_items" USING btree ("household_id","status");--> statement-breakpoint
CREATE INDEX "stock_lots_household_item_idx" ON "stock_lots" USING btree ("household_id","item_id");--> statement-breakpoint
CREATE INDEX "stock_lots_expiration_idx" ON "stock_lots" USING btree ("expiration_date");--> statement-breakpoint
CREATE INDEX "stock_movements_household_item_idx" ON "stock_movements" USING btree ("household_id","item_id");--> statement-breakpoint
CREATE INDEX "stock_movements_lot_idx" ON "stock_movements" USING btree ("stock_lot_id");--> statement-breakpoint
CREATE INDEX "storage_locations_household_id_idx" ON "storage_locations" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "storage_locations_household_name_unique" ON "storage_locations" USING btree ("household_id","name");--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."assert_household_has_owner"("target_household_id" uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
	IF target_household_id IS NULL THEN
		RETURN;
	END IF;

	IF EXISTS (SELECT 1 FROM "public"."households" WHERE "id" = target_household_id)
		AND NOT EXISTS (
			SELECT 1
			FROM "public"."household_members"
			WHERE "household_id" = target_household_id
				AND "role" = 'owner'
		) THEN
		RAISE EXCEPTION 'household % must have at least one owner', target_household_id
			USING ERRCODE = '23514',
				CONSTRAINT = 'household_members_household_owner_required';
	END IF;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."enforce_household_owner_after_household_change"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	PERFORM "public"."assert_household_has_owner"(NEW."id");
	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."enforce_household_owner_after_member_change"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF TG_OP IN ('UPDATE', 'DELETE') THEN
		PERFORM "public"."assert_household_has_owner"(OLD."household_id");
	END IF;

	IF TG_OP IN ('INSERT', 'UPDATE') THEN
		PERFORM "public"."assert_household_has_owner"(NEW."household_id");
	END IF;

	RETURN COALESCE(NEW, OLD);
END;
$$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "households_owner_required_after_insert"
AFTER INSERT ON "public"."households"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "public"."enforce_household_owner_after_household_change"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "household_members_owner_required_after_insert"
AFTER INSERT ON "public"."household_members"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "public"."enforce_household_owner_after_member_change"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "household_members_owner_required_after_update"
AFTER UPDATE ON "public"."household_members"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "public"."enforce_household_owner_after_member_change"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "household_members_owner_required_after_delete"
AFTER DELETE ON "public"."household_members"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "public"."enforce_household_owner_after_member_change"();
