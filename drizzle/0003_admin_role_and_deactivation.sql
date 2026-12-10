ALTER TYPE "public"."user_role" ADD VALUE 'admin';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deactivated_at" timestamp with time zone;