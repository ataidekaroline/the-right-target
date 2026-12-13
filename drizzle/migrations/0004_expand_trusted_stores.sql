CREATE OR REPLACE FUNCTION public.allowed_offer_url(url text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT url ~* '^https://([a-z0-9-]+\.)*(kabum\.com\.br|pichau\.com\.br|terabyteshop\.com\.br|mercadolivre\.com\.br|mercadolibre\.com|shopee\.com\.br|aliexpress\.com|amazon\.com\.br|gigantec\.com\.br|patoloco\.com\.br|gkinfostore\.com\.br|waz\.com\.br|guerradigital\.com\.br|inpower\.com\.br|fgtec\.com\.br|magazineluiza\.com\.br)(/|$)' $function$;

CREATE OR REPLACE FUNCTION public.allowed_store(store text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT store = ANY (ARRAY['KaBuM!','Pichau','TerabyteShop','Amazon BR','AliExpress','Gigantec','Patoloco','GK InfoStore','WAZ','Guerra Digital','Inpower','FGTEC','Magalu','Mercado Livre','Shopee']) $function$;

ALTER TABLE public.monitored_products DROP CONSTRAINT IF EXISTS monitored_products_best_store_check;
ALTER TABLE public.monitored_products ADD CONSTRAINT monitored_products_best_store_check CHECK (best_store IS NULL OR public.allowed_store(best_store));
ALTER TABLE public.price_history DROP CONSTRAINT IF EXISTS price_history_store_check;
ALTER TABLE public.price_history ADD CONSTRAINT price_history_store_check CHECK (public.allowed_store(store));
ALTER TABLE public.product_offers DROP CONSTRAINT IF EXISTS product_offers_store_check;
ALTER TABLE public.product_offers ADD CONSTRAINT product_offers_store_check CHECK (public.allowed_store(store));