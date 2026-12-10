ALTER TABLE "audit_event"
  DROP CONSTRAINT audit_event_deletion_keeps_only_client_id,
  ADD CONSTRAINT audit_event_deletion_keeps_only_client_id CHECK (
    CASE
      WHEN event IN ('client_deleted', 'client_deleted_after_retention')
        THEN deleted_client_id IS NOT NULL AND client_id IS NULL AND form_id IS NULL
      ELSE deleted_client_id IS NULL
    END
  );

-- AlterTable
ALTER TABLE "audit_event" DROP COLUMN "form_type";
