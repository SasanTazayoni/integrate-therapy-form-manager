ALTER TABLE "audit_event"
  ADD CONSTRAINT audit_event_deletion_is_anonymous CHECK (
    event NOT IN ('client_deleted', 'client_deleted_after_retention')
    OR (client_id IS NULL AND form_id IS NULL AND form_type IS NULL)
  );
