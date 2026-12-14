BEGIN;
CREATE ROLE xsus_relational_approval_writer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE TABLE public.xsus_relational_approval_audit (
 review_id uuid PRIMARY KEY,
 reviewer_id uuid NOT NULL,
 owner_id uuid NOT NULL,
 project_id uuid NOT NULL,
 operation text NOT NULL CHECK (operation IN ('approve','revoke')),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.xsus_relational_approval_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xsus_relational_approval_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.xsus_relational_approval_audit FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO xsus_relational_approval_writer;
GRANT INSERT ON public.xsus_relational_approval_audit TO xsus_relational_approval_writer;
CREATE POLICY xsus_approval_audit_insert ON public.xsus_relational_approval_audit FOR INSERT TO xsus_relational_approval_writer WITH CHECK (true);
GRANT SELECT, INSERT ON public.xsus_relational_reviewed_specs TO xsus_relational_approval_writer;
GRANT UPDATE(status,reviewed_at) ON public.xsus_relational_reviewed_specs TO xsus_relational_approval_writer;
CREATE POLICY xsus_approval_writer_read ON public.xsus_relational_reviewed_specs FOR SELECT TO xsus_relational_approval_writer USING (true);
CREATE POLICY xsus_approval_writer_insert ON public.xsus_relational_reviewed_specs FOR INSERT TO xsus_relational_approval_writer WITH CHECK (status='approved');
CREATE POLICY xsus_approval_writer_revoke ON public.xsus_relational_reviewed_specs FOR UPDATE TO xsus_relational_approval_writer USING (status='approved') WITH CHECK (status='revoked');
COMMIT;
