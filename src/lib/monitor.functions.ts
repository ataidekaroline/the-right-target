import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { storeForUrl } from './monitor';
const productInput = z.object({ name: z.string().trim().min(2).max(220), category: z.enum(['Placas de Vídeo','Monitores','Armazenamento & RAM','Controles & Periféricos','Console','Outros']), target_price: z.number().positive().max(1000000), is_urgent: z.boolean(), direct_urls: z.array(z.string().url().refine(url => !!storeForUrl(url), 'Use apenas links das lojas permitidas.')).max(5) });
function checkOwner(claims: Record<string, unknown>) { if (claims['email'] !== 'owner@example.com') throw new Error('Acesso não autorizado.'); }
export const listProducts = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  checkOwner(context.claims);
  const { data, error } = await context.supabase.from('monitored_products').select('*').order('is_urgent', { ascending: false }).order('priority_order');
  if (error) throw new Error('Não foi possível carregar seus produtos.');
  if (!data.length) return [];
  const offers = await context.supabase.from('product_offers').select('product_id,store').in('product_id', data.map(p => p.id)).limit(3000);
  if (offers.error) throw new Error('Não foi possível carregar as lojas dos produtos.');
  return data.map(p => ({ ...p, offer_stores: [...new Set(offers.data.filter(o => o.product_id === p.id).map(o => o.store))] }));
});
export const getProductDetail = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  checkOwner(context.claims);
  const since = new Date(); since.setMonth(since.getMonth() - 6);
  const [history, offers] = await Promise.all([context.supabase.from('price_history').select('*').eq('product_id', data.id).gte('recorded_at', since.toISOString()).order('recorded_at').limit(5000), context.supabase.from('product_offers').select('*').eq('product_id', data.id).order('price')]);
  if (history.error || offers.error) throw new Error('Não foi possível carregar o histórico.'); return { history: history.data, offers: offers.data };
});
export const addProduct = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(productInput).handler(async ({ context, data }) => {
  checkOwner(context.claims);
  const { data: product, error } = await context.supabase.from('monitored_products').insert(data).select().single();
  if (error) throw new Error('Não foi possível salvar o produto.');
  try { const { syncProduct } = await import('./prices.server'); const result = await syncProduct(context.supabase, product); return { id: product.id, warning: result.found ? null : 'Produto salvo. Ainda não encontramos uma oferta confirmada.' }; }
  catch (error) { console.error('Initial sync failed:', error); return { id: product.id, warning: 'Produto salvo. A busca de preços não terminou; tente atualizar novamente.' }; }
});
export const updateProduct = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid(), target_price: z.number().positive().max(1000000).optional(), is_urgent: z.boolean().optional() })).handler(async ({ context, data }) => {
  checkOwner(context.claims); const patch = { ...(data.target_price !== undefined ? { target_price: data.target_price, last_alert_price: null } : {}), ...(data.is_urgent !== undefined ? { is_urgent: data.is_urgent } : {}) }; const { error } = await context.supabase.from('monitored_products').update(patch).eq('id', data.id); if (error) throw new Error('Não foi possível atualizar o produto.'); return { success: true };
});
export const deleteProduct = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  checkOwner(context.claims); const { error } = await context.supabase.from('monitored_products').delete().eq('id', data.id); if (error) throw new Error('Não foi possível excluir o produto.'); return { success: true };
});
export const syncPrices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  checkOwner(context.claims); const { data: product, error } = await context.supabase.from('monitored_products').select('*').eq('id', data.id).single(); if (error) throw new Error('Produto não encontrado.');
  const { syncProduct } = await import('./prices.server'); return syncProduct(context.supabase, product);
});
export const searchOffers = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ term: z.string().trim().min(2).max(180) })).handler(async ({ context, data }) => {
  checkOwner(context.claims); const { findOffers } = await import('./prices.server'); return findOffers(data.term);
});

export const findEquivalents = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ query: z.string().trim().min(2).max(600).refine(q => !/^https?:\/\//i.test(q) || !!storeForUrl(q), 'Use apenas links das lojas permitidas.') })).handler(async ({ context, data }) => {
  checkOwner(context.claims); const { findEquivalentListings } = await import('./equivalents.server'); return findEquivalentListings(data.query);
});

export const getAlertSettings = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  checkOwner(context.claims); const { alertsEnabled, webhookConfigured } = await import('./alerts.server');
  return { configured: webhookConfigured(), enabled: await alertsEnabled(context.supabase) };
});
export const setAlertsEnabled = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ enabled: z.boolean() })).handler(async ({ context, data }) => {
  checkOwner(context.claims); const { error } = await context.supabase.from('alert_settings').upsert({ id: true, enabled: data.enabled, updated_at: new Date().toISOString() }); if (error) throw new Error('Não foi possível salvar a configuração de alertas.'); return { enabled: data.enabled };
});
export const sendTestAlert = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  checkOwner(context.claims); const { sendAlert, TEST_ALERT } = await import('./alerts.server'); return { ok: await sendAlert(TEST_ALERT) };
});
