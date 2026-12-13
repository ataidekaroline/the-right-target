CREATE OR REPLACE FUNCTION public.allowed_offer_url(url text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT url ~* '^https://([a-z0-9-]+\.)*(kabum\.com\.br|pichau\.com\.br|terabyteshop\.com\.br|mercadolivre\.com\.br|mercadolibre\.com|shopee\.com\.br|aliexpress\.com)(/|$)' $function$;

ALTER TABLE public.monitored_products DROP CONSTRAINT monitored_products_best_store_check;
ALTER TABLE public.monitored_products ADD CONSTRAINT monitored_products_best_store_check CHECK (best_store = ANY (ARRAY['KaBuM!','Pichau','TerabyteShop','Mercado Livre','Shopee','AliExpress']));
ALTER TABLE public.price_history DROP CONSTRAINT price_history_store_check;
ALTER TABLE public.price_history ADD CONSTRAINT price_history_store_check CHECK (store = ANY (ARRAY['KaBuM!','Pichau','TerabyteShop','Mercado Livre','Shopee','AliExpress']));
ALTER TABLE public.product_offers DROP CONSTRAINT product_offers_store_check;
ALTER TABLE public.product_offers ADD CONSTRAINT product_offers_store_check CHECK (store = ANY (ARRAY['KaBuM!','Pichau','TerabyteShop','Mercado Livre','Shopee','AliExpress']));