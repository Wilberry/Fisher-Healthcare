-- Reconstruct the reviewed Fisher QA runtime grants after a schema/data restore
-- performed WITHOUT ownership or ACLs. Never run against a running deployment.
-- Caller must use ONE transaction, exact restored DB name, explicitly set
-- SET LOCAL fisher.qa_restore_ack = 'reviewed-qa-restore', and pre-create the
-- four dedicated login roles using approved credential management. No passwords
-- are accepted, generated or modified by this SQL.
DO $qa_restore$
DECLARE
 roles text[] := ARRAY['fisher_qa_reader','fisher_qa_account','fisher_qa_identity','fisher_qa_session'];
 role_list text;
 target text := current_database();
 relation record;
BEGIN
 IF target NOT IN ('fisher_auth_qa','fisher_restore_test')
    OR current_setting('fisher.qa_restore_ack',true) IS DISTINCT FROM 'reviewed-qa-restore' THEN
  RAISE EXCEPTION 'Require explicitly acknowledged, isolated Fisher QA restore target';
 END IF;
 IF to_regclass('fisher_identity.active_patient_session') IS NULL OR
    to_regclass('public.users') IS NULL OR to_regclass('public.fisher_migrations') IS NULL THEN
  RAISE EXCEPTION 'Restored reviewed schema required before runtime grants';
 END IF;
 IF (SELECT count(*) FROM pg_roles WHERE rolname=ANY(roles) AND rolcanlogin
     AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
     AND NOT rolreplication AND NOT rolbypassrls) <> cardinality(roles)
    OR EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname=ANY(roles))
    OR EXISTS (SELECT 1 FROM pg_database d JOIN pg_roles r ON r.oid=d.datdba WHERE d.datname=target AND r.rolname=ANY(roles))
    OR EXISTS (SELECT 1 FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE n.nspname IN ('public','fisher_identity') AND r.rolname=ANY(roles))
    OR EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_roles r ON r.oid=c.relowner
      WHERE n.nspname IN ('public','fisher_identity') AND r.rolname=ANY(roles))
    OR EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner
      WHERE n.nspname IN ('public','fisher_identity') AND r.rolname=ANY(roles)) THEN
  RAISE EXCEPTION 'Dedicated unprivileged non-owning login roles required';
 END IF;
 SELECT string_agg(quote_ident(name),',') INTO role_list FROM unnest(roles) name;
 -- Permissions in this restored database only. Never edit role memberships or credentials.
 EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC,%s',target,role_list);
 EXECUTE format('GRANT CONNECT ON DATABASE %I TO %s',target,role_list);
 EXECUTE format('REVOKE ALL ON SCHEMA public,fisher_identity FROM PUBLIC,%s',role_list);
 EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public,fisher_identity FROM PUBLIC,%s',role_list);
 EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public,fisher_identity FROM PUBLIC,%s',role_list);
 EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public,fisher_identity FROM PUBLIC,%s',role_list);
 -- Table-level REVOKE does not reliably remove independent column ACLs.
 FOR relation IN SELECT n.nspname,c.relname,string_agg(quote_ident(a.attname),',' ORDER BY a.attnum) AS columns
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
  WHERE n.nspname IN ('public','fisher_identity') AND c.relkind IN ('r','p','v','m','f')
    AND a.attnum>0 AND NOT a.attisdropped GROUP BY n.nspname,c.relname
 LOOP
  EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE %I.%I FROM PUBLIC,%s',
    relation.columns,relation.nspname,relation.relname,role_list);
 END LOOP;
 EXECUTE format('ALTER ROLE fisher_qa_reader IN DATABASE %I SET default_transaction_read_only=on',target);
 EXECUTE format('ALTER ROLE fisher_qa_session IN DATABASE %I SET default_transaction_read_only=on',target);
END
$qa_restore$;

GRANT USAGE ON SCHEMA public TO fisher_qa_reader,fisher_qa_account;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO fisher_qa_reader;
GRANT SELECT (id,identity_subject,email,updated_at), INSERT (identity_subject,email), UPDATE (email,updated_at)
 ON public.users TO fisher_qa_account;
GRANT USAGE ON SCHEMA fisher_identity TO fisher_qa_identity,fisher_qa_session;
GRANT SELECT,INSERT,UPDATE,DELETE ON
 fisher_identity."user",fisher_identity."session",fisher_identity."account",
 fisher_identity."verification",fisher_identity."jwks",fisher_identity."rateLimit" TO fisher_qa_identity;
GRANT SELECT ON fisher_identity.active_patient_session TO fisher_qa_session;
