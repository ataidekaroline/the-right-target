export function RadarLogo({ className = "", size = 40 }: { className?: string; size?: number }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="2" opacity=".28"/><circle cx="24" cy="24" r="12" stroke="currentColor" strokeWidth="2" opacity=".5"/><circle cx="24" cy="24" r="5" stroke="currentColor" strokeWidth="2"/><path d="M24 24 37.5 10.5M11 28l8 6 9-10 9 4" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/><circle cx="37" cy="28" r="3" fill="currentColor"/></svg>;
}
export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className="brand"><div className="brand-icon"><RadarLogo size={compact ? 34 : 40}/></div><div><span className="brand-name">Monitoramento<span>Personalizado</span></span>{!compact && <span className="brand-caption">SEU RADAR DE MELHORES ESCOLHAS</span>}</div></div>;
}
