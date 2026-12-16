import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { z } from 'zod';
export const Route = createFileRoute('/api/public/sync-prices')({ server: { handlers: { POST: async ({ request }) => {
  const failure = await authenticateCronRequest(request); if (failure) return failure;
  const input = z.object({ product_id: z.string().uuid().optional() }).safeParse(await request.json().catch(() => ({})));
  if (!input.success) return Response.json({ error: 'Solicitação inválida' }, { status: 400 });
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { syncProduct } = await import('@/lib/prices.server');
  let query = supabaseAdmin.from('monitored_products').select('*').order('priority_order').limit(100);
  if (input.data.product_id) query = query.eq('id', input.data.product_id);
  const { needsSync } = await import('@/lib/monitor');
  const { data: rows, error } = await query; if (error) return Response.json({ error: 'Falha na sincronização' }, { status: 500 });
  // The sweep skips products checked in the last six hours; a call for one product always runs.
  const now = Date.now(); const data = input.data.product_id ? rows : rows.filter(product => needsSync(product.last_checked_at, now));
  let updated = 0; let failed = 0;
  // Three products at a time keep the daily run short without flooding the stores.
  for (let i = 0; i < data.length; i += 3) {
    const results = await Promise.allSettled(data.slice(i, i + 3).map(product => syncProduct(supabaseAdmin, product)));
    for (const result of results) { if (result.status === 'fulfilled') { if (result.value.found) updated++; } else { console.error('Daily sync:', result.reason); failed++; } }
  }
  return Response.json({ success: failed === 0, updated, failed, skipped: rows.length - data.length });
} } } });
