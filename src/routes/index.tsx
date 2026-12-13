import { createFileRoute } from '@tanstack/react-router';
import { Login } from '@/components/login';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Monitoramento Personalizado | Acesso restrito' }, { name: 'description', content: 'Seu radar privado de ofertas e histórico de preços. Entre para acompanhar seus próximos upgrades.' }, { property: 'og:title', content: 'Monitoramento Personalizado' }, { property: 'og:description', content: 'Radar Inteligente de Ofertas e Histórico de Preços.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: Login,
});
