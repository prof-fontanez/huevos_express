-- Order form prices and ATH Móvil payments.
-- Run once, before deploying the server.

-- Platos and Caja are prices per unit. "alta" is charged once per
-- high-priority order. Items match the values used by the order form.
CREATE TABLE order_prices (
    item VARCHAR(20) NOT NULL PRIMARY KEY,
    price DECIMAL(8, 2) NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO order_prices (item, price) VALUES
    ('Platos', 12.00),
    ('Caja', 140.00),
    ('alta', 20.00);

CREATE TABLE ath_payments (
    id CHAR(36) NOT NULL PRIMARY KEY,
    ecommerce_id VARCHAR(64) NOT NULL,
    auth_token TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    total DECIMAL(8, 2) NOT NULL,
    reference_number VARCHAR(100) NULL,
    order_data JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ath_payments_ecommerce_id (ecommerce_id),
    KEY idx_ath_payments_status (status)
);
