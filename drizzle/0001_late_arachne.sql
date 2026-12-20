CREATE TYPE "public"."board_period_status" AS ENUM('DRAFT', 'ACTIVE', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."legal_document_category" AS ENUM('SK_DKM', 'AKTA_WAKAF', 'SERTIFIKAT_TANAH', 'IMB_PBG', 'NPWP', 'AD_ART', 'REKENING_RESMI', 'LAINNYA');--> statement-breakpoint
CREATE TYPE "public"."work_program_status" AS ENUM('DRAFT', 'SUBMITTED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TABLE "board_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" "board_period_status" DEFAULT 'DRAFT' NOT NULL,
	"decree_document_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "committee_positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"board_period_id" uuid NOT NULL,
	"department_id" uuid,
	"user_id" uuid,
	"full_name" text NOT NULL,
	"position_title" text NOT NULL,
	"phone" text,
	"is_public" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"description" text,
	"tupoksi" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"category" "legal_document_category" NOT NULL,
	"title" text NOT NULL,
	"document_number" text,
	"issuer" text,
	"issued_at" date,
	"expires_at" date,
	"file_id" uuid,
	"notes" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_program_budget_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"work_program_id" uuid NOT NULL,
	"label" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'unit' NOT NULL,
	"unit_price" bigint DEFAULT 0 NOT NULL,
	"total_price" bigint DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mosque_id" uuid NOT NULL,
	"board_period_id" uuid NOT NULL,
	"department_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"target_output" text,
	"start_date" date,
	"end_date" date,
	"budget_amount" bigint DEFAULT 0 NOT NULL,
	"progress_pct" smallint DEFAULT 0 NOT NULL,
	"status" "work_program_status" DEFAULT 'DRAFT' NOT NULL,
	"submitted_at" timestamp with time zone,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"revision_note" text,
	"is_public" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "board_periods" ADD CONSTRAINT "board_periods_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_periods" ADD CONSTRAINT "board_periods_decree_document_id_legal_documents_id_fk" FOREIGN KEY ("decree_document_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_positions" ADD CONSTRAINT "committee_positions_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_positions" ADD CONSTRAINT "committee_positions_board_period_id_board_periods_id_fk" FOREIGN KEY ("board_period_id") REFERENCES "public"."board_periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_positions" ADD CONSTRAINT "committee_positions_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_positions" ADD CONSTRAINT "committee_positions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_program_budget_items" ADD CONSTRAINT "work_program_budget_items_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_program_budget_items" ADD CONSTRAINT "work_program_budget_items_work_program_id_work_programs_id_fk" FOREIGN KEY ("work_program_id") REFERENCES "public"."work_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_programs" ADD CONSTRAINT "work_programs_mosque_id_mosques_id_fk" FOREIGN KEY ("mosque_id") REFERENCES "public"."mosques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_programs" ADD CONSTRAINT "work_programs_board_period_id_board_periods_id_fk" FOREIGN KEY ("board_period_id") REFERENCES "public"."board_periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_programs" ADD CONSTRAINT "work_programs_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_programs" ADD CONSTRAINT "work_programs_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_programs" ADD CONSTRAINT "work_programs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "board_periods_mosque_active_uq" ON "board_periods" USING btree ("mosque_id") WHERE "board_periods"."status" = 'ACTIVE';--> statement-breakpoint
CREATE INDEX "board_periods_mosque_idx" ON "board_periods" USING btree ("mosque_id");--> statement-breakpoint
CREATE INDEX "committee_positions_mosque_period_idx" ON "committee_positions" USING btree ("mosque_id","board_period_id");--> statement-breakpoint
CREATE UNIQUE INDEX "departments_mosque_name_uq" ON "departments" USING btree ("mosque_id","name");--> statement-breakpoint
CREATE INDEX "legal_documents_mosque_expires_idx" ON "legal_documents" USING btree ("mosque_id","expires_at");--> statement-breakpoint
CREATE INDEX "work_program_budget_items_program_idx" ON "work_program_budget_items" USING btree ("work_program_id");--> statement-breakpoint
CREATE INDEX "work_programs_mosque_period_status_idx" ON "work_programs" USING btree ("mosque_id","board_period_id","status");--> statement-breakpoint
CREATE INDEX "work_programs_mosque_dept_idx" ON "work_programs" USING btree ("mosque_id","department_id");--> statement-breakpoint
ALTER TABLE "mosque_invitations" ADD CONSTRAINT "mosque_invitations_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mosque_members" ADD CONSTRAINT "mosque_members_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;