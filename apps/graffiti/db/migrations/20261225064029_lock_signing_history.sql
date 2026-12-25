-- The signing history is evidence, so it stays as it was written. Deleting a draft or a team clears `envelopeId` from
-- inside the foreign key's own trigger, and that is the only change let through.
-- `void db seed` drops the tables but not this function, so it may already be here.
CREATE OR REPLACE FUNCTION "refuse_document_audit_log_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'UPDATE'
		AND pg_trigger_depth() > 1
		AND to_jsonb(NEW) - 'envelopeId' = to_jsonb(OLD) - 'envelopeId'
	THEN
		RETURN NEW;
	END IF;

	RAISE EXCEPTION 'The signing history cannot be changed or deleted';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "DocumentAuditLog_refuse_change" BEFORE UPDATE OR DELETE ON "DocumentAuditLog" FOR EACH ROW EXECUTE FUNCTION "refuse_document_audit_log_change"();
