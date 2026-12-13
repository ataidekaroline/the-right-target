import { useState, type FormEvent } from 'react';
import { useNavigate, useHydrated } from '@tanstack/react-router';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, TrendingDown, Zap, ScanLine, Check, CircleHelp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Brand, RadarLogo } from './brand';

export function Login() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const hydrated = useHydrated();
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try {
      const email = String(form.get('email') ?? '').trim().toLowerCase();
      const password = String(form.get('password') ?? '');
      if (email !== 'owner@example.com') { setError('Acesso não autorizado. Confira seu e-mail e senha.'); return; }
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError || !data.user) { setError('Não foi possível entrar. Confira seu e-mail e senha.'); return; }
      await navigate({ to: '/dashboard', replace: true });
    } catch { setError('Não foi possível conectar. Tente novamente em instantes.'); }
    finally { setBusy(false); }
  }
  return <div className="login-page">
    <header className="login-header"><Brand compact/><span className="private-label"><span className="live-dot"/> Ambiente privado</span></header>
    <main className="login-main">
      <section className="login-story" aria-label="Seu radar inteligente">
        <div className="eyebrow"><span/> MAIS INTELIGÊNCIA. MENOS IMPULSO.</div>
        <h1>O preço certo.<br/>No <span>momento certo.</span></h1>
        <p className="story-description">Seu próximo upgrade merece uma boa oferta.<br className="desktop-break"/> Deixe o radar acompanhar os preços por você.</p>
        <div className="radar-scene" aria-hidden="true">
          <div className="radar-grid"/><div className="radar-orbit orbit-one"/><div className="radar-orbit orbit-two"/><div className="radar-orbit orbit-three"/><div className="radar-orbit orbit-four"/><div className="radar-cross horizontal"/><div className="radar-cross vertical"/><div className="radar-sector"/><div className="radar-center"><RadarLogo size={45}/></div>
          <div className="radar-point point-one"/><div className="radar-point point-two"/><div className="radar-point point-three"/>
          <div className="radar-note note-one"><div className="note-icon"><TrendingDown size={19}/></div><div><strong>Boas ofertas no radar</strong><span>Você define a meta. Nós acompanhamos.</span></div><span className="note-check"><Check size={14}/></span></div>
          <div className="radar-note note-two"><div className="note-icon cyan"><ScanLine size={19}/></div><div><strong>Seu próximo upgrade</strong><span>Monitoramento personalizado</span></div></div>
          <span className="radar-coordinate">RADAR ATIVO / 360°</span>
        </div>
        <div className="story-features"><span><Zap size={15}/> Ofertas inteligentes</span><span><TrendingDown size={15}/> Histórico de preços</span><span><ShieldCheck size={15}/> Lojas confiáveis</span></div>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <div className="lock-symbol"><LockKeyhole size={23}/></div>
        <span className="card-eyebrow">SEU ESPAÇO, SUAS ESCOLHAS</span>
        <h2 id="login-title">Bem-vinda ao seu radar.</h2>
        <p className="login-subtitle">Acesso Restrito — Painel Pessoal</p>
        <div className="login-divider"/>
        <form onSubmit={login}>
          <label htmlFor="email">E-mail</label>
          <div className="input-wrap"><Mail size={18}/><input id="email" name="email" type="email" placeholder="Seu e-mail de acesso" autoComplete="username" required/></div>
          <div className="password-label"><label htmlFor="password">Senha</label><span><LockKeyhole size={11}/> Acesso seguro</span></div>
          <div className="input-wrap"><LockKeyhole size={18}/><input id="password" name="password" type={visible ? 'text' : 'password'} placeholder="Sua senha pessoal" autoComplete="current-password" minLength={6} required/><button type="button" className="password-toggle" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="primary-button login-submit" type="submit" disabled={busy || !hydrated}>{busy ? 'Entrando…' : 'Entrar no Painel'}<ArrowRight size={18}/></button>
        </form>
        <p className="access-note"><ShieldCheck size={15}/> Este painel é exclusivo para você.</p>
        <div className="secure-bottom"><span className="live-dot"/> Conexão protegida <span className="secure-separator">•</span> Seus dados, só seus.</div>
      </section>
    </main>
    <footer className="login-footer"><span>Monitoramento Personalizado <span className="footer-dot">/</span> Radar Inteligente de Ofertas e Histórico de Preços</span><span><ShieldCheck size={13}/> Privacidade em primeiro lugar</span></footer>
  </div>;
}
