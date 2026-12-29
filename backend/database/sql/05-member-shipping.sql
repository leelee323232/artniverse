-- MySQL / MariaDB：在 phpMyAdmin 選取測試資料庫後整份執行，可重複匯入。
SET NAMES utf8mb4;
SELECT COUNT(*) INTO @has_full_address
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'address';

SELECT COUNT(*) INTO @has_street
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'address_line1';

-- A partially upgraded database may already have both columns. Prefer a populated street.
SET @repair = IF(@has_full_address = 1 AND @has_street = 1,
    'UPDATE users SET address_line1 = address WHERE NULLIF(TRIM(address_line1), '''') IS NULL AND address IS NOT NULL',
    'SELECT ''No street values to merge'' AS result');
PREPARE repair_street FROM @repair;
EXECUTE repair_street;
DEALLOCATE PREPARE repair_street;

-- Generate one ALTER with just the missing fields and reuse the original column when present.
SELECT GROUP_CONCAT(
    CONCAT('ADD COLUMN `', spec.field_name, '` VARCHAR(', spec.max_length, ') NULL')
    ORDER BY spec.field_name SEPARATOR ', '
) INTO @add_fields
FROM (
    SELECT 'first_name' AS field_name, 40 AS max_length
    UNION ALL SELECT 'last_name', 40
    UNION ALL SELECT 'country', 2
    UNION ALL SELECT 'postal_code', 20
    UNION ALL SELECT 'state', 60
    UNION ALL SELECT 'city', 60
    UNION ALL SELECT 'address_line1', 200
    UNION ALL SELECT 'address_line2', 100
) AS spec
LEFT JOIN information_schema.COLUMNS AS existing
    ON existing.TABLE_SCHEMA = DATABASE() AND existing.TABLE_NAME = 'users'
    AND existing.COLUMN_NAME = spec.field_name
WHERE existing.COLUMN_NAME IS NULL
    AND (spec.field_name <> 'address_line1' OR @has_full_address = 0);

SET @street_change = CASE
    WHEN @has_full_address = 1 AND @has_street = 0 THEN 'CHANGE COLUMN `address` `address_line1` VARCHAR(200) NULL'
    WHEN @has_full_address = 1 AND @has_street = 1 THEN 'DROP COLUMN `address`'
    ELSE NULL
END;
SET @changes = CONCAT_WS(', ', @street_change, @add_fields);
SET @ddl = IF(@changes = '', 'SELECT ''Shipping fields already installed'' AS result', CONCAT('ALTER TABLE `users` ', @changes));
PREPARE install_shipping FROM @ddl;
EXECUTE install_shipping;
DEALLOCATE PREPARE install_shipping;

-- 舊表單會在完整地址前加上「台灣 」。只移除明確的國家前綴，避免結帳時重複帶入。
UPDATE users
SET country = 'TW', address_line1 = TRIM(SUBSTRING(address_line1, 4))
WHERE (country IS NULL OR country = 'TW')
  AND LEFT(address_line1, 3) IN ('台灣 ', '臺灣 ')
  AND CHAR_LENGTH(TRIM(SUBSTRING(address_line1, 4))) > 0;

-- Expected: 8 shipping fields and 0 stored summaries.
SELECT DATABASE() AS database_name,
       SUM(COLUMN_NAME IN ('first_name', 'last_name', 'country', 'postal_code',
                          'state', 'city', 'address_line1', 'address_line2')) AS shipping_fields,
       SUM(COLUMN_NAME = 'address') AS stored_address_summaries
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users';
