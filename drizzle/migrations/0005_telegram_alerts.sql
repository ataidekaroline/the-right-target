ALTER TABLE public.monitored_products ADD COLUMN IF NOT EXISTS last_alert_price numeric;

CREATE TABLE public.alert_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.alert_settings TO authenticated;
GRANT ALL ON public.alert_settings TO service_role;
ALTER TABLE public.alert_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads alert settings" ON public.alert_settings FOR SELECT TO authenticated USING ((auth.jwt() ->> 'email') = 'owner@example.com');
CREATE POLICY "Owner updates alert settings" ON public.alert_settings FOR UPDATE TO authenticated USING ((auth.jwt() ->> 'email') = 'owner@example.com') WITH CHECK ((auth.jwt() ->> 'email') = 'owner@example.com');
CREATE POLICY "Owner creates alert settings" ON public.alert_settings FOR INSERT TO authenticated WITH CHECK ((auth.jwt() ->> 'email') = 'owner@example.com');
INSERT INTO public.alert_settings (id, enabled) VALUES (true, true);