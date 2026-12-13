import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { listProducts } from '@/lib/monitor.functions';
import { Dashboard } from '@/components/dashboard';
const productsQuery = () => queryOptions({ queryKey: ['products'], queryFn: () => listProducts(), staleTime: 30000 });
export const Route = createFileRoute('/_authenticated/dashboard')({
  validateSearch: z.object({ category: z.string().optional(), store: z.string().optional(), q: z.string().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery()),
  head: () => ({ meta: [{ title: 'Meu radar | Monitoramento Personalizado' }, { name: 'description', content: 'Acompanhe suas metas e histórico de preços nas lojas confiáveis.' }, { property: 'og:title', content: 'Meu radar de ofertas' }, { property: 'og:description', content: 'Monitoramento Personalizado — painel privado.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  pendingComponent: () => <div className="loading-page">Preparando seu radar…</div>,
  errorComponent: ({ reset }) => <div className="loading-page"><h1>Não foi possível carregar seu radar.</h1><button className="primary-button" onClick={reset}>Tentar novamente</button></div>,
  notFoundComponent: () => <div className="loading-page">Página não encontrada.</div>,
  component: DashboardPage,
});
function DashboardPage() { const { data } = useSuspenseQuery(productsQuery()); return <Dashboard products={data}/>; }
