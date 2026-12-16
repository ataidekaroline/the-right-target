CREATE OR REPLACE FUNCTION public.allowed_offer_url(url text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT url ~* '^https://([a-z0-9-]+\.)*(kabum\.com\.br|pichau\.com\.br|terabyteshop\.com\.br|mercadolivre\.com\.br|mercadolibre\.com|shopee\.com\.br|aliexpress\.com|amazon\.com\.br|gigantec\.com\.br|patoloco\.com\.br|gkinfostore\.com\.br|waz\.com\.br|guerradigital\.com\.br|inpower\.com\.br|fgtec\.com\.br|magazineluiza\.com\.br|leitura\.com\.br|travessa\.com\.br|martinsfontespaulista\.com\.br|livrariadavila\.com\.br|panini\.com\.br|harpercollins\.com\.br|estantevirtual\.com\.br|companhiadasletras\.com\.br|lg\.com|fortrek\.com\.br|aleph\.com\.br|editoraaleph\.com\.br|darksidebooks\.com\.br)(/|$)' $function$;

CREATE OR REPLACE FUNCTION public.allowed_store(store text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT store = ANY (ARRAY['KaBuM!','Pichau','TerabyteShop','Amazon BR','AliExpress','Gigantec','Patoloco','GK InfoStore','WAZ','Guerra Digital','Inpower','FGTEC','Magalu','Mercado Livre','Shopee','Livraria Leitura','Livraria da Travessa','Martins Fontes Paulista','Livraria da Vila','Panini','HarperCollins','Estante Virtual','Companhia das Letras','LG Brasil','Fortrek','Editora Aleph','DarkSide Books']) $function$;