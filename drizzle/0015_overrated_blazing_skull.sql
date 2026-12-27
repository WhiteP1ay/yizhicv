CREATE TABLE "ai_topup_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"pack_id" text NOT NULL,
	"provider" text DEFAULT 'waffo' NOT NULL,
	"provider_order_id" text,
	"currency" text DEFAULT 'CNY' NOT NULL,
	"pay_amount_minor" integer NOT NULL,
	"amount_pico_cny" bigint NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "ai_topup_orders_provider_order_id_unique" UNIQUE("provider_order_id"),
	CONSTRAINT "ai_topup_orders_status_check" CHECK ("ai_topup_orders"."status" in ('pending', 'paid', 'failed', 'refunded')),
	CONSTRAINT "ai_topup_orders_amount_positive" CHECK ("ai_topup_orders"."pay_amount_minor" > 0 and "ai_topup_orders"."amount_pico_cny" > 0)
);
--> statement-breakpoint
CREATE TABLE "waffo_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" text NOT NULL,
	"mode" text NOT NULL,
	"event_type" text NOT NULL,
	"event_id" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waffo_webhook_events_store_id_mode_event_type_event_id_unique" UNIQUE("store_id","mode","event_type","event_id")
);
--> statement-breakpoint
ALTER TABLE "ai_topup_orders" ADD CONSTRAINT "ai_topup_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_topup_orders_user_id_created_at_index" ON "ai_topup_orders" USING btree ("user_id","created_at");