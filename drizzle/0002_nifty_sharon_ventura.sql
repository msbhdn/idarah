CREATE TYPE "public"."financial_account_type" AS ENUM('CASH', 'BANK', 'EWALLET');--> statement-breakpoint
CREATE TYPE "public"."financial_tx_status" AS ENUM('POSTED', 'VOIDED');--> statement-breakpoint
CREATE TYPE "public"."financial_tx_type" AS ENUM('INCOME', 'EXPENSE', 'TRANSFER');--> statement-breakpoint
CREATE TYPE "public"."period_lock_status" AS ENUM('LOCKED', 'UNLOCKED');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('UNVERIFIED', 'VERIFIED', 'NEEDS_CLARIFICATION');--> statement-breakpoint
CREATE TABLE "financial_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"name" text NOT NULL,
	"account_type" "financial_account_type" NOT NULL,
	"account_number" text,
	"account_holder" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financial_period_locks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"status" "period_lock_status" DEFAULT 'LOCKED' NOT NULL,
	"summary_snapshot" jsonb NOT NULL,
	"locked_by" uuid,
	"locked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unlocked_by" uuid,
	"unlocked_at" timestamp with time zone,
	"unlock_reason" text,
	CONSTRAINT "financial_period_locks_month_range" CHECK ("financial_period_locks"."month" >= 1 AND "financial_period_locks"."month" <= 12)
);
--> statement-breakpoint
CREATE TABLE "financial_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"tx_number" text NOT NULL,
	"type" "financial_tx_type" NOT NULL,
	"tx_date" date NOT NULL,
	"account_id" uuid NOT NULL,
	"destination_account_id" uuid,
	"fund_id" uuid NOT NULL,
	"destination_fund_id" uuid,
	"category_id" uuid,
	"amount" bigint NOT NULL,
	"description" text NOT NULL,
	"work_program_id" uuid,
	"counterparty_name" text,
	"attachment_file_id" uuid,
	"status" "financial_tx_status" DEFAULT 'POSTED' NOT NULL,
	"void_reason" text,
	"voided_by" uuid,
	"voided_at" timestamp with time zone,
	"verification_status" "verification_status" DEFAULT 'UNVERIFIED' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "financial_tx_amount_positive" CHECK ("financial_transactions"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "financial_tx_sequences" (
	"mosque_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"last_seq" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "financial_tx_sequences_mosque_id_year_pk" PRIMARY KEY("mosque_id","year")
);
--> statement-breakpoint
ALTER TABLE "financial_accounts" ADD CONSTRAINT "financial_accounts_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_period_locks" ADD CONSTRAINT "financial_period_locks_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_period_locks" ADD CONSTRAINT "financial_period_locks_locked_by_users_id_fk" FOREIGN KEY ("locked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_period_locks" ADD CONSTRAINT "financial_period_locks_unlocked_by_users_id_fk" FOREIGN KEY ("unlocked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_account_id_financial_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_destination_account_id_financial_accounts_id_fk" FOREIGN KEY ("destination_account_id") REFERENCES "public"."financial_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_fund_id_funds_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."funds"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_destination_fund_id_funds_id_fk" FOREIGN KEY ("destination_fund_id") REFERENCES "public"."funds"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_category_id_transaction_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."transaction_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_work_program_id_work_programs_id_fk" FOREIGN KEY ("work_program_id") REFERENCES "public"."work_programs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_attachment_file_id_files_id_fk" FOREIGN KEY ("attachment_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_tx_sequences" ADD CONSTRAINT "financial_tx_sequences_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "financial_accounts_mosque_name_uq" ON "financial_accounts" USING btree ("mosque_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "financial_period_locks_mosque_ym_uq" ON "financial_period_locks" USING btree ("mosque_id","year","month");--> statement-breakpoint
CREATE UNIQUE INDEX "financial_tx_mosque_number_uq" ON "financial_transactions" USING btree ("mosque_id","tx_number");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_date_idx" ON "financial_transactions" USING btree ("mosque_id","tx_date");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_fund_status_idx" ON "financial_transactions" USING btree ("mosque_id","fund_id","status");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_dest_fund_status_idx" ON "financial_transactions" USING btree ("mosque_id","destination_fund_id","status");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_account_status_idx" ON "financial_transactions" USING btree ("mosque_id","account_id","status");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_dest_account_status_idx" ON "financial_transactions" USING btree ("mosque_id","destination_account_id","status");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_program_idx" ON "financial_transactions" USING btree ("mosque_id","work_program_id");--> statement-breakpoint
CREATE INDEX "financial_tx_mosque_verification_idx" ON "financial_transactions" USING btree ("mosque_id","verification_status");