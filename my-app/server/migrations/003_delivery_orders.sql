-- ath_payments also keeps the orders to be paid on delivery (ON_DELIVERY). They
-- have no ATH Móvil payment, and no total if the prices could not be read.
-- Run once. The server works without it, but does not save those orders.
ALTER TABLE ath_payments MODIFY ecommerce_id VARCHAR(64) NULL, MODIFY total DECIMAL(8, 2) NULL;
