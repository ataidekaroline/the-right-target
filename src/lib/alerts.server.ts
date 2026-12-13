import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { alertPayload, shouldAlert, type Product } from './monitor';

// Price alerts leave only from the server, to the n8n webhook that forwards them to Telegram.
export function webhookConfigured(): boolean { return /^https:\/\//.test(process.env['ALERT_WEBHOOK_URL'] ?? ''); }
export const TEST_ALERT = { name: '[TESTE] Placa de Vídeo RTX 5060 8GB', current_price: 1799.9, target_price: 1900, original_price: 2117.5, best_store: 'KaBuM!', payment_condition: '15% OFF exclusivo no Pix', product_url: 'https://www.kabum.com.br/', is_urgent: true };
export async function sendAlert(payload: ReturnType<typeof alertPayload>): Promise<boolean> {
  const url = process.env['ALERT_WEBHOOK_URL']; if (!url || !webhookConfigured()) return false;
  try {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000) });
    if (!response.ok) console.error(`Alerta n8n [${response.status}]: ${(await response.text()).slice(0, 300)}`); else await response.body?.cancel();
    return response.ok;
  } catch (error) { console.error('Alerta n8n:', error instanceof Error ? error.message : 'falha de rede'); return false; }
}
export async function alertsEnabled(client: SupabaseClient<Database>): Promise<boolean> {
  const { data, error } = await client.from('alert_settings').select('enabled').maybeSingle();
  if (error) throw new Error('Não foi possível ler a configuração de alertas.');
  return data?.enabled ?? true;
}
// Never lets an alert failure undo a price update; the price already alerted is stored only after the webhook accepts it.
export async function notifyPriceAlert(client: SupabaseClient<Database>, product: Product): Promise<void> {
  try {
    if (!shouldAlert(product) || !webhookConfigured() || !(await alertsEnabled(client))) return;
    if (!(await sendAlert(alertPayload(product)))) return;
    const { error } = await client.from('monitored_products').update({ last_alert_price: product.current_price }).eq('id', product.id);
    if (error) console.error('Alerta n8n: preço alertado não foi salvo');
  } catch (error) { console.error('Alerta n8n:', error instanceof Error ? error.message : error); }
}
