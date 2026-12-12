ALTER TABLE "workspaces" DROP CONSTRAINT "workspaces_guest_has_passcode";--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "sessions_valid_after" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "signup_ip_hash" text;--> statement-breakpoint
CREATE INDEX "workspaces_signup_ip_created_idx" ON "workspaces" USING btree ("signup_ip_hash","created_at");--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_username_unique" UNIQUE("username");--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_guest_can_sign_in" CHECK ("workspaces"."is_owner" or "workspaces"."passcode_hash" is not null or ("workspaces"."username" is not null and "workspaces"."password_hash" is not null));--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_username_format" CHECK ("workspaces"."username" is null or "workspaces"."username" ~ '^[a-z0-9][a-z0-9_-]{2,29}$');