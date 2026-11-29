"use client";

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Smartphone, Zap, ChevronRight, Server, Plus, Layers } from 'lucide-react';
import { ECOSYSTEM_MODULES } from '../registry';

export default function ZapscoreFutebolModulePage() {
  const router = useRouter();
  const futebolModule = ECOSYSTEM_MODULES.find((m) => m.id === 'zapscore-futebol');

  return (
    <div className="space-y-[30px]" style={{ fontFamily: 'var(--font-outfit)' }}>
      {/* Header do Módulo Zapscore Futebol */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white">
              Módulo <span style={{ color: 'var(--primary)' }}>Zapscore Futebol</span>
            </h1>
            <span className="badge badge-ft">• ZAPSCORE API ACTIVE</span>
          </div>
          <p className="text-[var(--text-muted)] text-sm mt-2 max-w-2xl">
            Central de governança de aplicativos móveis da família Zapscore Futebol. Abriga atualmente o app mobile ZapscoreFut (Notícias, Vídeos e Artilharia), preparado para escalabilidade com novos apps.
          </p>
        </div>

        {/* Card de Instância DB / Conexão */}
        <div className="card p-4 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Server size={20} />
          </div>
          <div className="text-xs">
            <p className="text-[var(--text-muted)] font-semibold">Fonte de Dados</p>
            <p className="text-emerald-400 font-mono font-bold">
              Zapscore API Central
            </p>
          </div>
        </div>
      </div>

      {/* Grid de Aplicativos do Módulo */}
      <div className="space-y-[30px]">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center gap-3">
            <Layers size={20} className="text-emerald-400" />
            <span>Aplicativos Integrados & Ativos</span>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-[var(--surface-hover)] text-[var(--text-muted)] border border-[var(--border)]">
              {futebolModule?.leagues.length || 1} App Ativo
            </span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[30px]">
          {futebolModule?.leagues.map((app) => (
            <Link
              key={app.id}
              href={`/adminpanel/zapscore-futebol/${app.id}`}
              onClick={() => router.push(`/adminpanel/zapscore-futebol/${app.id}`)}
              className="card group hover:border-[var(--primary)] transition-all duration-300 flex flex-col justify-between cursor-pointer block relative z-10"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-2xl shrink-0">
                    {app.flag}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-white group-hover:text-[var(--primary)] transition-colors">
                      {app.name}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">{app.country}</p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-[var(--surface-hover)] text-emerald-400 border border-emerald-500/20">
                  ID: {app.id}
                </span>
              </div>

              <div className="pt-4 mt-4 border-t border-[var(--border)] flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-[11px]">
                  <Zap size={13} />
                  <span>Notícias • Vídeos • Artilharia</span>
                </div>
                <ChevronRight size={16} className="text-[var(--text-muted)] group-hover:text-[var(--primary)] group-hover:translate-x-1 transition-all" />
              </div>
            </Link>
          ))}

          {/* Placeholder para novos apps a serem desenvolvidos */}
          <div className="card border-dashed border-[var(--border)] hover:border-emerald-500/40 p-6 flex flex-col items-center justify-center text-center gap-3 transition-all min-h-[160px] opacity-75">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Plus size={24} />
            </div>
            <div>
              <p className="font-bold text-white text-sm">Novos Apps em Breve</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Este módulo abrigará os próximos aplicativos móveis a serem desenvolvidos.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
