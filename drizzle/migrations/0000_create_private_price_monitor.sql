CREATE FUNCTION public.allowed_offer_url(url text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT url ~* '^https://([a-z0-9-]+\.)*(kabum\.com\.br|pichau\.com\.br|terabyteshop\.com\.br|mercadolivre\.com\.br|mercadolibre\.com|shopee\.com\.br)(/|$)' $$;
CREATE TABLE public.monitored_products (
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, category text NOT NULL DEFAULT 'Outros', target_price numeric(12,2) NOT NULL CHECK(target_price > 0), current_price numeric(12,2), original_price numeric(12,2), payment_condition text, best_store text CHECK(best_store IN ('KaBuM!','Pichau','TerabyteShop','Mercado Livre','Shopee')), product_url text CHECK(product_url IS NULL OR public.allowed_offer_url(product_url)), image_url text, direct_urls text[] NOT NULL DEFAULT '{}', is_urgent boolean NOT NULL DEFAULT false, priority_order integer NOT NULL DEFAULT 100, last_checked_at timestamptz, sync_message text, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.monitored_products TO authenticated;
GRANT ALL ON public.monitored_products TO service_role;
ALTER TABLE public.monitored_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exclusive owner access" ON public.monitored_products FOR ALL TO authenticated USING ((select auth.jwt()->>'email') = 'owner@example.com') WITH CHECK ((select auth.jwt()->>'email') = 'owner@example.com');
CREATE INDEX monitored_products_priority_idx ON public.monitored_products(is_urgent DESC,priority_order);
CREATE TABLE public.price_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.monitored_products(id) ON DELETE CASCADE, price numeric(12,2) NOT NULL CHECK(price > 0), original_price numeric(12,2), payment_condition text NOT NULL, store text NOT NULL CHECK(store IN ('KaBuM!','Pichau','TerabyteShop','Mercado Livre','Shopee')), recorded_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.price_history TO authenticated;
GRANT ALL ON public.price_history TO service_role;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exclusive owner access" ON public.price_history FOR ALL TO authenticated USING ((select auth.jwt()->>'email') = 'owner@example.com') WITH CHECK ((select auth.jwt()->>'email') = 'owner@example.com');
CREATE INDEX price_history_product_date_idx ON public.price_history(product_id,recorded_at DESC);
CREATE TABLE public.product_offers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.monitored_products(id) ON DELETE CASCADE, title text NOT NULL, store text NOT NULL CHECK(store IN ('KaBuM!','Pichau','TerabyteShop','Mercado Livre','Shopee')), price numeric(12,2) NOT NULL CHECK(price > 0), original_price numeric(12,2), payment_condition text NOT NULL, url text NOT NULL CHECK(public.allowed_offer_url(url)), image_url text, checked_at timestamptz NOT NULL DEFAULT now(), UNIQUE(product_id,url));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.product_offers TO authenticated;
GRANT ALL ON public.product_offers TO service_role;
ALTER TABLE public.product_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exclusive owner access" ON public.product_offers FOR ALL TO authenticated USING ((select auth.jwt()->>'email') = 'owner@example.com') WITH CHECK ((select auth.jwt()->>'email') = 'owner@example.com');
CREATE INDEX product_offers_product_price_idx ON public.product_offers(product_id,price);
INSERT INTO public.monitored_products(name,category,target_price,priority_order) VALUES
('NVIDIA GeForce RTX 3060 (8GB ou 12GB GDDR6)','Placas de Vídeo',1500,1),
('NVIDIA GeForce RTX 5060 (8GB ou 12GB GDDR7)','Placas de Vídeo',2000,2),
('SSD 1TB / 960GB (Kingston, MSI, XPG ou SanDisk)','Armazenamento & RAM',350,3),
('PlayStation 5 (825GB ou 1TB - Padrão ou Slim com Controle DualSense)','Console',3000,4),
('Controle Sem Fio 8BitDo Ultimate 2','Controles & Periféricos',250,5),
('Controle Sem Fio GameSir T4 Nova Lite','Controles & Periféricos',150,6),
('Kit Memória RAM DDR3 Dual Channel (2x4GB ou 2x8GB)','Armazenamento & RAM',150,7),
('Headset Sem Fio Redragon Mira 7.1 (H868)','Controles & Periféricos',250,8),
('Monitor Gamer AOC Agon 34" QuadHD Ultrawide Curvo 180Hz 0.5ms (U34G4C)','Monitores',1800,9),
('Monitor Gamer Curvo Haiz 32" QHD 180Hz 1ms (R1500)','Monitores',1200,10),
('Monitor Gamer Curvo Samsung Odyssey G5 34" Ultrawide 165Hz 1ms','Monitores',1900,11),
('Monitor Gamer LG UltraGear 34" Curvo QuadHD 2K Ultrawide 160Hz 1ms FreeSync Premium MaxxAudio (34G600A)','Monitores',2000,12);