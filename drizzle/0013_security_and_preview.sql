CREATE TABLE "ai_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider_file_id" text NOT NULL,
	"filename" text NOT NULL,
	"byte_size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_files_provider_file_id_unique" UNIQUE("provider_file_id")
);
--> statement-breakpoint
DROP TABLE "ai_byok" CASCADE;--> statement-breakpoint
DROP TABLE "captchas" CASCADE;--> statement-breakpoint
DROP TABLE "phone_code_cooldowns" CASCADE;--> statement-breakpoint
ALTER TABLE "resumes" ADD COLUMN "preview" jsonb;--> statement-breakpoint
ALTER TABLE "ai_files" ADD CONSTRAINT "ai_files_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_files_user_id_created_at_index" ON "ai_files" USING btree ("user_id","created_at");