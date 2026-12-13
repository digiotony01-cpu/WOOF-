CREATE TABLE woof_solidarity_invoices (
  invoice_id TEXT PRIMARY KEY,
  charge_id TEXT NOT NULL UNIQUE,
  refuge_id TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency = 'eur'),
  paid_cents INTEGER NOT NULL CHECK (paid_cents > 0),
  refunded_cents INTEGER NOT NULL CHECK (refunded_cents BETWEEN 0 AND paid_cents),
  disputed INTEGER NOT NULL DEFAULT 0 CHECK (disputed IN (0, 1)),
  paid_at INTEGER NOT NULL,
  is_test INTEGER NOT NULL CHECK (is_test IN (0, 1))
);
--> statement-breakpoint
CREATE VIEW woof_solidarity_totals AS
SELECT
  refuge_id,
  is_test,
  COUNT(*) AS paid_invoices,
  SUM(CASE WHEN disputed = 0 THEN (paid_cents - refunded_cents + 1) / 2 ELSE 0 END) AS donation_cents,
  SUM(CASE WHEN disputed = 1 THEN (paid_cents - refunded_cents + 1) / 2 ELSE 0 END) AS review_cents
FROM woof_solidarity_invoices
GROUP BY refuge_id, is_test;
