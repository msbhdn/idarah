ALTER TYPE "public"."pending_registration_kind" ADD VALUE 'DIRECT_CREATE';--> statement-breakpoint
ALTER TABLE "pending_registrations" ALTER COLUMN "password_hash" DROP NOT NULL;