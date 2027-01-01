-- Retire the free trial offer.
-- Yves no longer offers a free 20/30-minute trial lesson, so the "trial"
-- package must not appear anywhere or be requestable. We deactivate it
-- rather than deleting the row, so existing purchase_requests that reference
-- it keep their foreign key and still resolve a package name in the UI.
--
-- The create-request RPC (request_package) only accepts packages where
-- is_active = true, and the student dashboard query filters on is_active = true,
-- so flipping this flag fully removes the free trial from the product.

UPDATE public.packages
SET is_active = false
WHERE slug = 'trial' AND is_free = true;
