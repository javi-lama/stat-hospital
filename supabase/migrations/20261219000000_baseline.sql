-- Baseline: production `public` schema as dumped on 2026-12-19.
-- Replaces schema.sql and migrations/01..05, which had drifted from production.
--
-- Already live in production: mark it as applied instead of running it there
--   supabase migration repair --status applied 20261219000000
--
-- Left out on purpose: the interim_* RLS policies. They hard-code one account id
-- and 20261219000300_team_access.sql drops them.

-- Production does not expose new tables to anonymous clients.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon;

CREATE TYPE "public"."patient_status" AS ENUM (
    'stable',
    'critical',
    'discharge_ready'
);

CREATE TYPE "public"."task_type" AS ENUM (
    'lab',
    'imaging',
    'admin',
    'procedure'
);

CREATE TYPE "public"."user_role" AS ENUM (
    'resident',
    'attending'
);

CREATE OR REPLACE FUNCTION "public"."archive_old_tasks"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
    archived_count INTEGER;
BEGIN
    WITH moved AS (
        DELETE FROM tasks
        WHERE (
            (is_completed = true AND due_date < NOW() - INTERVAL '30 days')
            OR
            (deleted_at IS NOT NULL AND deleted_at < NOW() - INTERVAL '7 days')
        )
        RETURNING *
    )
    INSERT INTO tasks_archive (
        id, patient_id, description, type, is_completed,
        due_date, steps, deleted_at, created_at, archive_reason
    )
    SELECT
        id, patient_id, description, type::TEXT, is_completed,
        due_date, steps, deleted_at, created_at,
        CASE
            WHEN deleted_at IS NOT NULL THEN 'deleted_aged'
            ELSE 'completed_aged'
        END
    FROM moved;

GET DIAGNOSTICS archived_count = ROW_COUNT;
    RETURN archived_count;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."check_task_health"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
    active_count INTEGER;
    threshold INTEGER := 5000;
BEGIN
    SELECT COUNT(*) INTO active_count
    FROM tasks
    WHERE deleted_at IS NULL;

IF active_count > threshold THEN
        IF NOT EXISTS (
            SELECT 1 FROM system_alerts
            WHERE alert_type = 'task_count_high'
            AND created_at > NOW() - INTERVAL '24 hours'
            AND acknowledged_at IS NULL
        ) THEN
            INSERT INTO system_alerts (alert_type, severity, message, metadata)
            VALUES (
                'task_count_high',
                CASE WHEN active_count > threshold * 2 THEN 'critical' ELSE 'warning' END,
                format('Task count (%s) exceeds threshold (%s)', active_count, threshold),
                jsonb_build_object('count', active_count, 'threshold', threshold)
            );
        END IF;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'resident');
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."update_daily_tracking_timestamp"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
begin
    new.updated_at = timezone('utc'::text, now());
    return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."validate_task_date"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
    IF NEW.due_date IS NOT NULL AND NEW.due_date < NOW() - INTERVAL '1 year' THEN
        RAISE EXCEPTION 'due_date cannot be more than 1 year in the past: %', NEW.due_date;
    END IF;

IF NEW.due_date IS NOT NULL AND NEW.due_date > NOW() + INTERVAL '1 year' THEN
        RAISE EXCEPTION 'due_date cannot be more than 1 year in the future: %', NEW.due_date;
    END IF;

RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS "public"."daily_clinical_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "patient_id" "uuid" NOT NULL,
    "log_date" "date" NOT NULL,
    "bh_completed" boolean DEFAULT false,
    "evo_completed" boolean DEFAULT false,
    "evo_author" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);

CREATE TABLE IF NOT EXISTS "public"."daily_tracking" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "patient_id" "uuid" NOT NULL,
    "tracking_date" "date" NOT NULL,
    "evos_done" boolean DEFAULT false NOT NULL,
    "bh_done" boolean DEFAULT false NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "assigned_md" "text"
);

COMMENT ON TABLE "public"."daily_tracking" IS 'Binary confirmation matrix for daily patient tracking (Evos & BH)';

COMMENT ON COLUMN "public"."daily_tracking"."tracking_date" IS 'DATE type (not TIMESTAMP) - stores YYYY-MM-DD without timezone to prevent timezone drift bugs';

COMMENT ON COLUMN "public"."daily_tracking"."evos_done" IS 'True if Evolucion was completed for this patient on this date';

COMMENT ON COLUMN "public"."daily_tracking"."bh_done" IS 'True if Balance Hidrico was completed for this patient on this date';

CREATE TABLE IF NOT EXISTS "public"."patients" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "bed_number" "text" NOT NULL,
    "admission_date" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "diagnosis" "text",
    "status" "public"."patient_status" DEFAULT 'stable'::"public"."patient_status",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "ward_id" "uuid"
);

CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "role" "public"."user_role" DEFAULT 'resident'::"public"."user_role" NOT NULL,
    "first_name" "text",
    "last_name" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "ward_id" "uuid"
);

CREATE TABLE IF NOT EXISTS "public"."system_alerts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "alert_type" "text" NOT NULL,
    "severity" "text" NOT NULL,
    "message" "text" NOT NULL,
    "metadata" "jsonb",
    "acknowledged_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."tasks" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "patient_id" "uuid" NOT NULL,
    "description" "text" NOT NULL,
    "type" "public"."task_type" DEFAULT 'admin'::"public"."task_type" NOT NULL,
    "is_completed" boolean DEFAULT false,
    "due_date" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "steps" "jsonb",
    "category" "text",
    "workflow_type" "text",
    "deleted_at" timestamp with time zone
);

COMMENT ON COLUMN "public"."tasks"."deleted_at" IS 'Timestamp when task was soft-deleted. NULL = active task.';

CREATE TABLE IF NOT EXISTS "public"."tasks_archive" (
    "id" "uuid" NOT NULL,
    "patient_id" "uuid" NOT NULL,
    "description" "text" NOT NULL,
    "type" "text" NOT NULL,
    "is_completed" boolean DEFAULT false,
    "due_date" timestamp with time zone,
    "steps" "jsonb",
    "deleted_at" timestamp with time zone,
    "created_at" timestamp with time zone NOT NULL,
    "archived_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "archive_reason" "text" NOT NULL
);

CREATE OR REPLACE VIEW "public"."v_system_health" WITH ("security_invoker"='true') AS
 SELECT ( SELECT "count"(*) AS "count"
           FROM "public"."tasks"
          WHERE ("tasks"."deleted_at" IS NULL)) AS "active_tasks",
    ( SELECT "count"(*) AS "count"
           FROM "public"."tasks_archive") AS "archived_tasks",
    ( SELECT "count"(*) AS "count"
           FROM "public"."system_alerts"
          WHERE ("system_alerts"."acknowledged_at" IS NULL)) AS "pending_alerts",
    ( SELECT "max"("tasks_archive"."archived_at") AS "max"
           FROM "public"."tasks_archive") AS "last_archive_run";

CREATE TABLE IF NOT EXISTS "public"."wards" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);

ALTER TABLE ONLY "public"."daily_clinical_logs"
    ADD CONSTRAINT "daily_clinical_logs_patient_id_log_date_key" UNIQUE ("patient_id", "log_date");

ALTER TABLE ONLY "public"."daily_clinical_logs"
    ADD CONSTRAINT "daily_clinical_logs_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."daily_tracking"
    ADD CONSTRAINT "daily_tracking_patient_date_unique" UNIQUE ("patient_id", "tracking_date");

ALTER TABLE ONLY "public"."daily_tracking"
    ADD CONSTRAINT "daily_tracking_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."patients"
    ADD CONSTRAINT "patients_bed_number_ward_unique" UNIQUE ("bed_number", "ward_id");

ALTER TABLE ONLY "public"."patients"
    ADD CONSTRAINT "patients_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."system_alerts"
    ADD CONSTRAINT "system_alerts_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."tasks_archive"
    ADD CONSTRAINT "tasks_archive_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."wards"
    ADD CONSTRAINT "wards_name_key" UNIQUE ("name");

ALTER TABLE ONLY "public"."wards"
    ADD CONSTRAINT "wards_pkey" PRIMARY KEY ("id");

CREATE INDEX "idx_daily_tracking_date" ON "public"."daily_tracking" USING "btree" ("tracking_date");

CREATE INDEX "idx_daily_tracking_patient" ON "public"."daily_tracking" USING "btree" ("patient_id");

CREATE INDEX "idx_system_alerts_unack" ON "public"."system_alerts" USING "btree" ("created_at") WHERE ("acknowledged_at" IS NULL);

CREATE INDEX "idx_tasks_archive_archived_at" ON "public"."tasks_archive" USING "btree" ("archived_at");

CREATE INDEX "idx_tasks_archive_date" ON "public"."tasks_archive" USING "btree" ("due_date");

CREATE INDEX "idx_tasks_archive_patient" ON "public"."tasks_archive" USING "btree" ("patient_id");

CREATE INDEX "idx_tasks_deleted_at" ON "public"."tasks" USING "btree" ("deleted_at") WHERE ("deleted_at" IS NOT NULL);

CREATE OR REPLACE TRIGGER "trg_validate_task_date" BEFORE INSERT OR UPDATE ON "public"."tasks" FOR EACH ROW EXECUTE FUNCTION "public"."validate_task_date"();

CREATE OR REPLACE TRIGGER "update_daily_tracking_timestamp" BEFORE UPDATE ON "public"."daily_tracking" FOR EACH ROW EXECUTE FUNCTION "public"."update_daily_tracking_timestamp"();

ALTER TABLE ONLY "public"."daily_clinical_logs"
    ADD CONSTRAINT "daily_clinical_logs_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."daily_tracking"
    ADD CONSTRAINT "daily_tracking_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."patients"
    ADD CONSTRAINT "patients_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "public"."wards"("id");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "public"."wards"("id");

ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE CASCADE;

ALTER TABLE "public"."daily_clinical_logs" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."daily_tracking" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."patients" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."system_alerts" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."tasks" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."tasks_archive" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."wards" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON FUNCTION "public"."archive_old_tasks"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."archive_old_tasks"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."archive_old_tasks"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."check_task_health"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."check_task_health"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_task_health"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."update_daily_tracking_timestamp"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."update_daily_tracking_timestamp"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_daily_tracking_timestamp"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."validate_task_date"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."validate_task_date"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_task_date"() TO "service_role";

GRANT ALL ON TABLE "public"."daily_clinical_logs" TO "service_role";

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."daily_tracking" TO "authenticated";
GRANT ALL ON TABLE "public"."daily_tracking" TO "service_role";

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."patients" TO "authenticated";
GRANT ALL ON TABLE "public"."patients" TO "service_role";

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";

GRANT ALL ON TABLE "public"."system_alerts" TO "service_role";

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."tasks" TO "authenticated";
GRANT ALL ON TABLE "public"."tasks" TO "service_role";

GRANT ALL ON TABLE "public"."tasks_archive" TO "service_role";

GRANT ALL ON TABLE "public"."v_system_health" TO "service_role";

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."wards" TO "authenticated";
GRANT ALL ON TABLE "public"."wards" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";

-- Not part of a `public` dump, but the app depends on both.
create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
