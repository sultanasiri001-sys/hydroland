BEGIN;

ALTER TABLE "CustomerNoticeEmail" ADD COLUMN IF NOT EXISTS "invoiceDocumentSha256" TEXT;

-- Keep invoice notices away from older link-only workers during a rolling
-- deployment. No new notice, recipient, budget reservation or send is created.
CREATE FUNCTION hl_invoice_email_attachment_queue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.event='INVOICE_ISSUED' AND NEW.state='PENDING' THEN
    NEW.state := 'INVOICE_PENDING';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER hl_invoice_email_attachment_queue BEFORE INSERT OR UPDATE OF state ON "CustomerNoticeEmail"
  FOR EACH ROW EXECUTE FUNCTION hl_invoice_email_attachment_queue();
UPDATE "CustomerNoticeEmail" SET state='INVOICE_PENDING' WHERE event='INVOICE_ISSUED' AND state='PENDING';

COMMIT;
