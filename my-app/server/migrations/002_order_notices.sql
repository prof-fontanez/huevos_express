-- When to send the notice of an order (email and Telegram) if it is still
-- pending. NULL: nothing to send. Run once, before deploying the server.
ALTER TABLE ath_payments ADD notify_after TIMESTAMP NULL;
