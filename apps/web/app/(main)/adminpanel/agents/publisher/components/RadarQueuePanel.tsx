"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Radar,
  Plus,
  Trash2,
  RefreshCw,
  Loader2,
  ExternalLink,
  Image as ImageIcon,
  CheckCircle2,
  Bell,
  X,
  ChevronDown,
  Power,
  Settings2,
  AlertCircle,
  Send,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

const API_URL = 'https://zapscore-zapscore-api.gtalg3.easypanel.host';

export interface RadarSource {
  id: string;
  name: string;
  url: string;
  league_id: string;
  league_name: string;
  daily_limit: number;
  active: boolean;
  last_scanned_at: string;
  last_run_date: string;
  last_error: string;
}

export interface RadarQueueItem {
  id: string;
  source_id: string;
  source_name: string;
  league_id: string;
  league_name: string;
  url: string;
  title: string;
  description: string;
  image_url: string;
  status: 'pending' | 'published' | 'dismissed';
  cycle_date: string;
  published_news_id?: string;
  content_hash?: string;
  push_code?: string;
  push_status?: 'none' | 'sent' | 'failed' | '';
  push_sent_at?: string;
  push_sent_count?: number;
  push_failed_count?: number;
  push_total_subscribers?: number;
  push_target?: string;
  push_error?: string;
  created?: string;
}

interface RadarQueuePanelProps {
  leagues: any[];
  getLeagueDisplayName: (l: any) => string;
  resolveLeagueInfo: (leagueOrId: any) => {
    leagueIdForPrisma?: string;
    externalId?: number;
    appSlug?: string;
    appName: string;
  };
  onPublished: (newsRecord: any) => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}

function getTodayBrtClient(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function RadarQueuePanel({
  leagues,
  getLeagueDisplayName,
  resolveLeagueInfo,
  onPublished,
  showToast,
}: RadarQueuePanelProps) {
  const [sources, setSources] = useState<RadarSource[]>([]);
  const [queue, setQueue] = useState<RadarQueueItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [runningCycle, setRunningCycle] = useState(false);
  const [runningSourceId, setRunningSourceId] = useState<string | null>(null);
  const [autoScanRunning, setAutoScanRunning] = useState(false);

  // Painel de gestão de fontes
  const [showSourcesPanel, setShowSourcesPanel] = useState(false);
  const [newSourceLeagueId, setNewSourceLeagueId] = useState('');
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceLimit, setNewSourceLimit] = useState(3);
  const [savingSource, setSavingSource] = useState(false);

  // Ações por item na fila + Modal de confirmação de Push + Filtro diário
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [expandedCompetition, setExpandedCompetition] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'processed'>('all');
  const [pushModalItem, setPushModalItem] = useState<RadarQueueItem | null>(null);
  const [pushModalTitle, setPushModalTitle] = useState('');
  const [pushModalBody, setPushModalBody] = useState('');
  const [pushModalSending, setPushModalSending] = useState(false);
  const [cycleProgress, setCycleProgress] = useState<{
    done: number;
    total: number;
    added: number;
    currentLabel: string;
    mode: 'auto' | 'manual';
  } | null>(null);
  const autoScanTriggeredRef = useRef(false);
  const cancelCycleRef = useRef(false);

  const loadSourcesAndQueue = async () => {
    try {
      const [srcRes, qRes] = await Promise.all([
        fetch('/api/admin/publisher-radar/sources', { cache: 'no-store' }),
        fetch('/api/admin/publisher-radar/queue?includeTodayPublished=1', { cache: 'no-store' }),
      ]);
      const srcJson = await srcRes.json().catch(() => ({ items: [] }));
      const qJson = await qRes.json().catch(() => ({ items: [] }));

      const loadedSources: RadarSource[] = Array.isArray(srcJson.items) ? srcJson.items : [];
      const loadedQueue: RadarQueueItem[] = Array.isArray(qJson.items) ? qJson.items : [];
      setSources(loadedSources);
      setQueue(loadedQueue);
      return { loadedSources, loadedQueue };
    } catch (err) {
      console.error('Erro ao carregar dados do radar:', err);
      return { loadedSources: [] as RadarSource[], loadedQueue: [] as RadarQueueItem[] };
    } finally {
      setLoadingData(false);
    }
  };

  const runSourcesInBatches = async (
    targetList: RadarSource[],
    opts: { autoOnly: boolean; force: boolean; mode: 'auto' | 'manual' },
  ) => {
    if (targetList.length === 0) return { totalAdded: 0, ranCount: 0, firstError: '' };

    cancelCycleRef.current = false;
    const BATCH_SIZE = 3;
    let done = 0;
    let totalAdded = 0;
    let firstError = '';

    setCycleProgress({
      done: 0,
      total: targetList.length,
      added: 0,
      currentLabel: targetList.slice(0, BATCH_SIZE).map((s) => s.name).join(', '),
      mode: opts.mode,
    });

    for (let i = 0; i < targetList.length; i += BATCH_SIZE) {
      if (cancelCycleRef.current) break;
      const batch = targetList.slice(i, i + BATCH_SIZE);

      setCycleProgress({
        done,
        total: targetList.length,
        added: totalAdded,
        currentLabel: batch.map((s) => s.name).join(', '),
        mode: opts.mode,
      });

      const batchResults = await Promise.all(
        batch.map(async (src) => {
          try {
            const res = await fetch('/api/admin/publisher-radar/cycle', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sourceId: src.id,
                autoOnly: opts.autoOnly,
                force: opts.force,
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              return { added: 0, error: data.error || `HTTP ${res.status}` };
            }
            const errItem = Array.isArray(data.details)
              ? data.details.find((d: any) => d.error)
              : null;
            return {
              added: Number(data.addedCount) || 0,
              error: errItem?.error ? `${src.name}: ${errItem.error}` : '',
            };
          } catch (err: any) {
            return { added: 0, error: `${src.name}: ${err?.message || 'Erro de rede'}` };
          }
        }),
      );

      for (const r of batchResults) {
        totalAdded += r.added;
        if (!firstError && r.error) firstError = r.error;
      }

      done += batch.length;
      setCycleProgress({
        done,
        total: targetList.length,
        added: totalAdded,
        currentLabel: batch.map((s) => s.name).join(', '),
        mode: opts.mode,
      });

      // Atualiza fila ao vivo a cada lote concluído
      await loadSourcesAndQueue();
    }

    setCycleProgress(null);
    return { totalAdded, ranCount: done, firstError };
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const { loadedSources } = await loadSourcesAndQueue();
      if (!active || autoScanTriggeredRef.current) return;

      const todayBrt = getTodayBrtClient();
      const pendingAutoSources = loadedSources.filter(
        (s) => s.active !== false && s.last_run_date !== todayBrt,
      );

      if (pendingAutoSources.length > 0) {
        autoScanTriggeredRef.current = true;
        setAutoScanRunning(true);
        try {
          const { totalAdded } = await runSourcesInBatches(pendingAutoSources, {
            autoOnly: true,
            force: false,
            mode: 'auto',
          });
          if (active && totalAdded > 0) {
            showToast(
              'success',
              `Varredura automática diária concluída: ${totalAdded} notícia(s) adicionada(s) à fila!`,
            );
          }
        } catch (err) {
          console.warn('Erro na varredura automática diária:', err);
        } finally {
          if (active) setAutoScanRunning(false);
        }
      }
    })();

    return () => {
      active = false;
      cancelCycleRef.current = true;
    };
  }, []);

  const handleRunCycle = async (sourceId?: string) => {
    if (sourceId) {
      setRunningSourceId(sourceId);
      try {
        const res = await fetch('/api/admin/publisher-radar/cycle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceId,
            autoOnly: false,
            force: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Falha ao executar ciclo de varredura.');
        }

        await loadSourcesAndQueue();

        const errDetails = Array.isArray(data.details)
          ? data.details.filter((d: any) => d.error)
          : [];

        if (data.addedCount > 0) {
          showToast('success', `${data.addedCount} nova(s) notícia(s) capturada(s)!`);
        } else if (errDetails.length > 0) {
          showToast(
            'error',
            `Nenhuma notícia capturada. Falha em ${errDetails[0].sourceName}: ${errDetails[0].error}`,
          );
        } else {
          showToast('success', 'Nenhuma notícia nova além das já listadas/publicadas.');
        }
      } catch (err: any) {
        showToast('error', err.message || 'Erro ao rodar ciclo do radar.');
      } finally {
        setRunningSourceId(null);
      }
      return;
    }

    const activeSources = sources.filter((s) => s.active !== false);
    if (activeSources.length === 0) return;

    setRunningCycle(true);
    try {
      const { totalAdded, ranCount, firstError } = await runSourcesInBatches(activeSources, {
        autoOnly: false,
        force: true,
        mode: 'manual',
      });

      if (cancelCycleRef.current) {
        showToast('success', `Ciclo interrompido em ${ranCount}/${activeSources.length} fonte(s) (${totalAdded} capturada(s)).`);
      } else if (totalAdded > 0) {
        showToast('success', `Ciclo concluído: ${totalAdded} nova(s) notícia(s) em ${ranCount} fonte(s)!`);
      } else if (firstError) {
        showToast('error', `Nenhuma nova notícia capturada. ${firstError}`);
      } else {
        showToast('success', 'Ciclo concluído: nenhuma notícia nova além das já listadas/publicadas.');
      }
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao rodar ciclo do radar.');
    } finally {
      setRunningCycle(false);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceLeagueId || !newSourceName.trim() || !newSourceUrl.trim()) {
      showToast('error', 'Preencha competição, nome e URL da fonte.');
      return;
    }

    setSavingSource(true);
    try {
      const leagueObj = leagues.find((l) => String(l.id) === String(newSourceLeagueId));
      const leagueName = leagueObj ? getLeagueDisplayName(leagueObj) : newSourceLeagueId;

      const res = await fetch('/api/admin/publisher-radar/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSourceName.trim(),
          url: newSourceUrl.trim(),
          league_id: newSourceLeagueId,
          league_name: leagueName,
          daily_limit: Number(newSourceLimit) || 3,
          active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao cadastrar fonte.');
      }

      setNewSourceName('');
      setNewSourceUrl('');
      setNewSourceLimit(3);
      showToast('success', `Fonte "${data.item?.name || newSourceName}" cadastrada no Radar!`);
      await loadSourcesAndQueue();
    } catch (err: any) {
      showToast('error', err.message || 'Falha ao cadastrar fonte.');
    } finally {
      setSavingSource(false);
    }
  };

  const handleToggleSource = async (src: RadarSource) => {
    try {
      const res = await fetch('/api/admin/publisher-radar/sources', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: src.id, active: !src.active }),
      });
      if (!res.ok) throw new Error('Erro ao atualizar status da fonte.');
      setSources((prev) =>
        prev.map((s) => (s.id === src.id ? { ...s, active: !s.active } : s)),
      );
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao alternar fonte.');
    }
  };

  const handleDeleteSource = async (src: RadarSource) => {
    try {
      const res = await fetch(`/api/admin/publisher-radar/sources?id=${encodeURIComponent(src.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Erro ao remover fonte.');
      setSources((prev) => prev.filter((s) => s.id !== src.id));
      showToast('success', `Fonte "${src.name}" removida.`);
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao remover fonte.');
    }
  };

  const handleDismissItem = async (item: RadarQueueItem) => {
    setBusyItemId(item.id);
    try {
      const res = await fetch('/api/admin/publisher-radar/queue', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: 'dismissed' }),
      });
      if (!res.ok) throw new Error('Falha ao descartar notícia.');
      setQueue((prev) => prev.filter((q) => q.id !== item.id));
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao descartar notícia.');
    } finally {
      setBusyItemId(null);
    }
  };

  const openPushConfirmModal = (item: RadarQueueItem) => {
    if (item.push_status === 'sent') {
      showToast('error', `Push já enviado (${item.push_code || item.content_hash}). Envio duplicado bloqueado.`);
      return;
    }
    setPushModalItem(item);
    setPushModalTitle(`📰 ${item.title}`);
    setPushModalBody(
      item.description?.trim() || 'Confira os detalhes completos desta notícia no aplicativo.',
    );
  };

  const resolveTargetForItem = (item: RadarQueueItem) => {
    const leagueObj = leagues.find(
      (l) => String(l.id) === String(item.league_id) || String(l.externalId) === String(item.league_id),
    );
    return resolveLeagueInfo(leagueObj || item.league_id);
  };

  const handleDispatchItem = async (
    item: RadarQueueItem,
    withPush: boolean,
    overrides?: { customTitle?: string; customBody?: string },
  ) => {
    setBusyItemId(item.id);
    if (withPush) setPushModalSending(true);
    try {
      const targetInfo = resolveTargetForItem(item);

      const res = await fetch('/api/admin/publisher-radar/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          withPush,
          customTitle: overrides?.customTitle,
          customBody: overrides?.customBody,
          targetLeagueExternalId: targetInfo.externalId,
          targetAppSlug: targetInfo.appSlug,
          targetAppName: targetInfo.appName,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 409) {
        if (data.item) {
          setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, ...data.item } : q)));
        }
        showToast('error', data.error || 'Ação bloqueada: notícia ou push já enviado.');
        if (withPush) setPushModalItem(null);
        return;
      }

      if (!res.ok && !data.item) {
        throw new Error(data.error || 'Erro ao processar notícia no Agente Publicador.');
      }

      if (data.item) {
        setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, ...data.item } : q)));
      }
      if (data.newsRecord) {
        onPublished(data.newsRecord);
      }

      if (withPush) {
        const p = data.push;
        setPushModalItem(null);
        if (p?.status === 'sent') {
          if (p.totalSubscribers === 0) {
            showToast(
              'success',
              `Publicada e Push registrado (${p.code}) em ${p.target || targetInfo.appName}, porém com 0 dispositivos inscritos.`,
            );
          } else {
            showToast(
              'success',
              `Push ${p.code} enviado para ${p.target || targetInfo.appName}: ${p.sentCount}/${p.totalSubscribers} entregues${p.failedCount > 0 ? ` (${p.failedCount} falhas)` : ''}!`,
            );
          }
        } else {
          showToast(
            'error',
            `Notícia publicada (#${data.publishedNewsId || 'ok'}), mas o Push FALHOU: ${p?.error || data.error || 'Erro desconhecido'}`,
          );
        }
      } else {
        showToast(
          'success',
          `Notícia publicada em ${item.league_name || 'Competição'} (${data.contentHash || ''})! Você pode enviar Push quando desejar.`,
        );
      }
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao publicar notícia da fila.');
    } finally {
      setBusyItemId(null);
      setPushModalSending(false);
    }
  };

  // Métricas reais do dia (calculadas diretamente da fila carregada)
  const dailyMetrics = useMemo(() => {
    let pending = 0;
    let publishedToday = 0;
    let pushSent = 0;
    let pushFailed = 0;
    let totalDelivered = 0;
    let totalFailedDeliveries = 0;

    for (const item of queue) {
      if (item.status === 'pending') {
        pending++;
      } else if (item.status === 'published') {
        publishedToday++;
        if (item.push_status === 'sent') {
          pushSent++;
          totalDelivered += Number(item.push_sent_count || 0);
          totalFailedDeliveries += Number(item.push_failed_count || 0);
        } else if (item.push_status === 'failed') {
          pushFailed++;
          totalFailedDeliveries += Number(item.push_failed_count || 0);
        }
      }
    }

    return {
      pending,
      publishedToday,
      pushSent,
      pushFailed,
      totalDelivered,
      totalFailedDeliveries,
    };
  }, [queue]);

  // Agrupa fila separada por competição (respeitando filtro Pendentes / Publicadas / Todas Hoje)
  const groupedCompetitions = useMemo(() => {
    const map = new Map<
      string,
      {
        leagueId: string;
        leagueName: string;
        sourcesCount: number;
        items: RadarQueueItem[];
        pendingCount: number;
        publishedCount: number;
        pushSentCount: number;
      }
    >();

    for (const src of sources) {
      const key = src.league_id || 'sem-liga';
      const existing = map.get(key);
      if (existing) {
        existing.sourcesCount++;
      } else {
        const lObj = leagues.find((l) => String(l.id) === String(key));
        map.set(key, {
          leagueId: key,
          leagueName: src.league_name || (lObj ? getLeagueDisplayName(lObj) : key),
          sourcesCount: 1,
          items: [],
          pendingCount: 0,
          publishedCount: 0,
          pushSentCount: 0,
        });
      }
    }

    for (const item of queue) {
      if (statusFilter === 'pending' && item.status !== 'pending') continue;
      if (statusFilter === 'processed' && item.status !== 'published') continue;

      const key = item.league_id || 'sem-liga';
      let group = map.get(key);
      if (!group) {
        const lObj = leagues.find((l) => String(l.id) === String(key));
        group = {
          leagueId: key,
          leagueName: item.league_name || (lObj ? getLeagueDisplayName(lObj) : key),
          sourcesCount: 0,
          items: [],
          pendingCount: 0,
          publishedCount: 0,
          pushSentCount: 0,
        };
        map.set(key, group);
      }
      group.items.push(item);
      if (item.status === 'pending') group.pendingCount++;
      if (item.status === 'published') group.publishedCount++;
      if (item.push_status === 'sent') group.pushSentCount++;
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.pendingCount !== a.pendingCount) return b.pendingCount - a.pendingCount;
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.leagueName.localeCompare(b.leagueName, 'pt-BR');
    });
  }, [sources, queue, leagues, getLeagueDisplayName, statusFilter]);

  const activeSourcesCount = sources.filter((s) => s.active !== false).length;

  return (
    <div className="bg-[#121824] border border-white/10 rounded-2xl p-6 shadow-xl space-y-5">
      {/* Cabeçalho do Radar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Radar className="w-5 h-5 text-emerald-400" />
            Radar Semi-Automático por Competição
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {dailyMetrics.pending} pendente{dailyMetrics.pending === 1 ? '' : 's'}
            </span>
          </h2>
          <p className="text-xs text-white/55 mt-1">
            Varredura automática 1x/dia + ciclo sob demanda a partir das suas fontes cadastradas ({activeSourcesCount}{' '}
            ativa{activeSourcesCount === 1 ? '' : 's'}) no PocketBase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {autoScanRunning && (
            <span className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Varredura automática do dia...
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowSourcesPanel((v) => !v)}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/85 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5 text-emerald-400" />
            Fontes ({sources.length})
          </button>
          <button
            type="button"
            onClick={() => handleRunCycle()}
            disabled={runningCycle || autoScanRunning || activeSourcesCount === 0}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {runningCycle ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Buscando Ciclo...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Rodar Ciclo Agora
              </>
            )}
          </button>
        </div>
      </div>

      {/* Barra de Progresso ao Vivo em Lotes (evita timeout com 40+ fontes) */}
      {cycleProgress && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400 flex-shrink-0" />
              <span className="font-bold text-white truncate">
                {cycleProgress.mode === 'auto' ? 'Varredura automática do dia' : 'Ciclo em andamento'}:{' '}
                {cycleProgress.done}/{cycleProgress.total} fontes
              </span>
              <span className="text-[11px] font-mono text-emerald-300 flex-shrink-0">
                (+{cycleProgress.added} novas)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                cancelCycleRef.current = true;
              }}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-red-500/20 text-white/80 hover:text-red-300 text-[11px] font-bold flex-shrink-0 cursor-pointer transition-colors"
            >
              Parar
            </button>
          </div>
          <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              style={{
                width: `${Math.max(4, Math.round((cycleProgress.done / Math.max(1, cycleProgress.total)) * 100))}%`,
              }}
            />
          </div>
          <p className="text-[11px] text-white/55 truncate">
            Lote atual: {cycleProgress.currentLabel}
          </p>
        </div>
      )}

      {/* Painel Retrátil: Cadastro e Gestão de Fontes do Publicador */}
      {(showSourcesPanel || (!loadingData && sources.length === 0)) && (
        <div className="bg-slate-950/60 border border-white/10 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              Cadastrar Fonte Exclusiva do Publicador (Página de Competição ou RSS)
            </h3>
          </div>

          <form onSubmit={handleAddSource} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-white/70 mb-1">Competição *</label>
              <select
                value={newSourceLeagueId}
                onChange={(e) => setNewSourceLeagueId(e.target.value)}
                required
                className="w-full bg-[#172030] border border-white/10 rounded-lg px-2.5 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
              >
                <option value="">Selecione a competição...</option>
                {leagues.map((l) => (
                  <option key={l.id} value={l.id}>
                    {getLeagueDisplayName(l)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-white/70 mb-1">Nome da Fonte *</label>
              <input
                type="text"
                value={newSourceName}
                onChange={(e) => setNewSourceName(e.target.value)}
                placeholder="Ex: GE Rondônia - Rondoniense"
                required
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2.5 py-2 text-white placeholder-white/30 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-medium text-white/70 mb-1">URL da Página ou RSS *</label>
              <input
                type="url"
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="https://ge.globo.com/ro/futebol/campeonato-rondoniense/"
                required
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2.5 py-2 text-white placeholder-white/30 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="md:col-span-1">
              <label className="block text-[11px] font-medium text-white/70 mb-1">Qtd/Dia</label>
              <input
                type="number"
                min={1}
                max={20}
                value={newSourceLimit}
                onChange={(e) => setNewSourceLimit(Number(e.target.value) || 3)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-2 text-white text-xs text-center focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="md:col-span-1">
              <button
                type="submit"
                disabled={savingSource}
                className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
              >
                {savingSource ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Salvar
              </button>
            </div>
          </form>

          {/* Lista de Fontes Cadastradas */}
          {sources.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/5">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-white/[0.03] border border-white/5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{src.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/20 font-semibold">
                        {src.league_name || src.league_id}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-white/60 font-mono">
                        {src.daily_limit || 3}/ciclo
                      </span>
                      {!src.active && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                          Pausada
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-white/40 truncate mt-0.5">{src.url}</div>
                    {src.last_error && (
                      <div className="text-[10px] text-red-400 flex items-center gap-1 mt-0.5">
                        <AlertCircle className="w-3 h-3 flex-shrink-0" />
                        {src.last_error}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRunCycle(src.id)}
                      disabled={runningSourceId === src.id || runningCycle}
                      title="Rodar ciclo só nesta fonte"
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/25 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      {runningSourceId === src.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      Buscar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSource(src)}
                      title={src.active ? 'Pausar fonte' : 'Ativar fonte'}
                      className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        src.active
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                          : 'bg-white/5 border-white/10 text-white/40 hover:text-white'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSource(src)}
                      title="Excluir fonte"
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Barra de Métricas do Dia + Filtros Rápidos */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#0e1420] border border-white/10 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/80 font-semibold">
            Pendentes: <strong className="text-emerald-300">{dailyMetrics.pending}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-200 font-semibold">
            Publicadas hoje: <strong>{dailyMetrics.publishedToday}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/25 text-indigo-200 font-semibold">
            Pushes enviados: <strong>{dailyMetrics.pushSent}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-200 font-semibold">
            Entregas FCM: <strong>{dailyMetrics.totalDelivered}</strong>
          </span>
          {(dailyMetrics.pushFailed > 0 || dailyMetrics.totalFailedDeliveries > 0) && (
            <span className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 font-semibold">
              Falhas: <strong>{dailyMetrics.pushFailed} push / {dailyMetrics.totalFailedDeliveries} envios</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Todas (${queue.length})` },
              { id: 'pending', label: `Pendentes (${dailyMetrics.pending})` },
              { id: 'processed', label: `Publicadas/Push (${dailyMetrics.publishedToday})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Fila Separada por Competição */}
      {loadingData ? (
        <div className="flex items-center justify-center py-8 text-white/50 text-xs gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Carregando fontes e fila do Radar...
        </div>
      ) : groupedCompetitions.length === 0 ? (
        <div className="text-center py-8 text-xs text-white/40 border border-dashed border-white/10 rounded-xl">
          Cadastre sua primeira fonte acima (ex.: página do GE estadual ou RSS) e clique em{' '}
          <strong className="text-white/70">Rodar Ciclo Agora</strong>.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedCompetitions.map((group) => {
            const isCollapsed = expandedCompetition !== group.leagueId;
            return (
              <div
                key={group.leagueId}
                className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedCompetition((prev) =>
                      prev === group.leagueId ? null : group.leagueId
                    )
                  }
                  className="w-full px-4 py-3 flex items-center justify-between bg-white/[0.02] hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{group.leagueName}</span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        group.pendingCount > 0
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/5 text-white/40'
                      }`}
                    >
                      {group.pendingCount} pendente{group.pendingCount === 1 ? '' : 's'}
                    </span>
                    {group.publishedCount > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                        {group.publishedCount} publicada{group.publishedCount === 1 ? '' : 's'}
                        {group.pushSentCount > 0 ? ` • ${group.pushSentCount} push` : ''}
                      </span>
                    )}
                    <span className="text-[10px] text-white/40">
                      ({group.sourcesCount} fonte{group.sourcesCount === 1 ? '' : 's'})
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-white/40 transition-transform ${
                      isCollapsed ? '-rotate-90' : 'rotate-0'
                    }`}
                  />
                </button>

                {!isCollapsed && (
                  <div className="p-3 border-t border-white/5">
                    {group.items.length === 0 ? (
                      <div className="text-center py-4 text-xs text-white/35">
                        Nenhuma notícia pendente nesta competição. Clique em{' '}
                        <strong className="text-white/60">Rodar Ciclo Agora</strong> para buscar novidades.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {group.items.map((item) => {
                          const isBusy = busyItemId === item.id;
                          const isPublished = item.status === 'published';
                          const isPushSent = item.push_status === 'sent';
                          const isPushFailed = item.push_status === 'failed';
                          return (
                            <div
                              key={item.id}
                              className={`rounded-xl bg-[#0e1420] border overflow-hidden flex flex-col justify-between transition-opacity ${
                                isPushSent
                                  ? 'border-indigo-500/30 opacity-75'
                                  : isPushFailed
                                  ? 'border-red-500/40'
                                  : isPublished
                                  ? 'border-emerald-500/35'
                                  : 'border-white/10'
                              }`}
                            >
                              <div>
                                {/* Thumb */}
                                <div className="relative h-36 bg-black/40 border-b border-white/5">
                                  {item.image_url ? (
                                    <img
                                      src={item.image_url}
                                      alt={item.title}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-white/25 text-[11px] gap-1">
                                      <ImageIcon className="w-5 h-5" />
                                      Sem capa detectada
                                    </div>
                                  )}
                                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[10px] font-bold text-emerald-300 border border-white/10">
                                    {item.source_name || 'Portal'}
                                  </span>
                                  {item.content_hash && (
                                    <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm text-[9px] font-mono text-white/75 border border-white/10">
                                      {item.content_hash}
                                    </span>
                                  )}
                                  <a
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Abrir matéria original"
                                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white/80 hover:text-white border border-white/10"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                {/* Conteúdo */}
                                <div className="p-3 space-y-2">
                                  <h4 className="text-xs font-bold text-white line-clamp-2 leading-snug">
                                    {item.title}
                                  </h4>
                                  {item.description && (
                                    <p className="text-[11px] text-white/55 line-clamp-2 leading-relaxed">
                                      {item.description}
                                    </p>
                                  )}

                                  {/* Badges de Status, Código Único e Métricas Reais */}
                                  {(isPublished || isPushSent || isPushFailed) && (
                                    <div className="pt-1 space-y-1">
                                      {isPublished && (
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-1 rounded-lg">
                                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                                          <span className="truncate">
                                            Publicada{item.published_news_id ? ` • #${item.published_news_id.slice(0, 8)}` : ''}
                                          </span>
                                        </div>
                                      )}
                                      {isPushSent && (
                                        <div
                                          className={`text-[10px] px-2 py-1 rounded-lg border space-y-0.5 ${
                                            (item.push_total_subscribers || 0) === 0
                                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                                              : 'bg-indigo-500/15 border-indigo-500/35 text-indigo-200'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-1 font-bold">
                                            <span className="flex items-center gap-1">
                                              <ShieldCheck className="w-3 h-3 shrink-0" />
                                              {(item.push_total_subscribers || 0) === 0
                                                ? 'Push sem inscritos (0)'
                                                : `Push Enviado: ${item.push_sent_count || 0}/${item.push_total_subscribers || 0}`}
                                            </span>
                                            {item.push_failed_count ? (
                                              <span className="text-amber-300">
                                                {item.push_failed_count} falha{item.push_failed_count === 1 ? '' : 's'}
                                              </span>
                                            ) : null}
                                          </div>
                                          {item.push_code && (
                                            <div className="font-mono text-[9px] text-white/60 truncate">
                                              {item.push_code}
                                              {item.push_target ? ` • ${item.push_target}` : ''}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                      {isPushFailed && (
                                        <div className="text-[10px] px-2 py-1 rounded-lg bg-red-500/15 border border-red-500/35 text-red-200 space-y-0.5">
                                          <div className="flex items-center gap-1 font-bold">
                                            <AlertTriangle className="w-3 h-3 shrink-0" />
                                            Falha no Push
                                          </div>
                                          {item.push_error && (
                                            <p className="text-[9.5px] text-red-200/80 line-clamp-2">
                                              {item.push_error}
                                            </p>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Ações com trava anti-duplicidade */}
                              <div className="p-2.5 pt-2 border-t border-white/5 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy || isPublished}
                                  onClick={() => handleDispatchItem(item, false)}
                                  title={isPublished ? 'Notícia já publicada' : 'Publicar somente a notícia'}
                                  className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-all disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {isPublished ? 'Publicada' : 'Publicar'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || isPushSent}
                                  onClick={() => openPushConfirmModal(item)}
                                  title={
                                    isPushSent
                                      ? `Push bloqueado (já enviado: ${item.push_code || item.content_hash})`
                                      : isPushFailed
                                      ? 'Tentar reenviar o Push sem duplicar a notícia'
                                      : isPublished
                                      ? 'Abrir confirmação para enviar Rich Push desta notícia já publicada'
                                      : 'Abrir confirmação para publicar e disparar Rich Push'
                                  }
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-all disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer ${
                                    isPushFailed
                                      ? 'bg-amber-600/90 hover:bg-amber-500'
                                      : 'bg-indigo-600/90 hover:bg-indigo-500'
                                  }`}
                                >
                                  {isPushFailed ? (
                                    <RotateCcw className="w-3 h-3" />
                                  ) : (
                                    <Bell className="w-3 h-3" />
                                  )}
                                  {isPushSent
                                    ? 'Push OK'
                                    : isPushFailed
                                    ? 'Reenviar'
                                    : isPublished
                                    ? 'Enviar Push'
                                    : '+ Push'}
                                </button>
                                {!isPublished && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDismissItem(item)}
                                    title="Descartar notícia"
                                    className="py-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/60 hover:text-red-300 border border-white/10 hover:border-red-500/30 text-[11px] font-bold flex items-center justify-center gap-1 transition-all disabled:opacity-40 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                    Descartar
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Rápido de Confirmação e Edição de Rich Push */}
      {pushModalItem && (() => {
        const target = resolveTargetForItem(pushModalItem);
        const alreadyPub = pushModalItem.status === 'published' && Boolean(pushModalItem.published_news_id);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-2xl bg-[#121824] border border-indigo-500/35 shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-indigo-500/10">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bell className="w-4 h-4 text-indigo-400" />
                    Confirmar Envio de Rich Push
                  </h3>
                  <p className="text-[11px] text-white/60 mt-0.5">
                    Destino: <strong className="text-indigo-200">{target.appName}</strong>
                    {target.appSlug ? ` (${target.appSlug})` : ''} • {pushModalItem.content_hash || 'Hash automático'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pushModalSending}
                  onClick={() => setPushModalItem(null)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div
                  className={`text-[11px] px-3 py-2 rounded-xl border flex items-center gap-2 ${
                    alreadyPub
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                      : 'bg-sky-500/10 border-sky-500/25 text-sky-200'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {alreadyPub
                      ? `Notícia já publicada (#${pushModalItem.published_news_id?.slice(0, 8)}). Apenas o Push será disparado (sem duplicar a matéria).`
                      : 'A notícia será publicada primeiro na API e só depois o Push será disparado (o torcedor já verá a matéria no app).'}
                  </span>
                </div>

                {pushModalItem.image_url && (
                  <div className="relative h-32 rounded-xl overflow-hidden border border-white/10 bg-black/40">
                    <img
                      src={pushModalItem.image_url}
                      alt={pushModalItem.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold text-white/85">
                      BigPicture anexada
                    </span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-white/75">Título do Push</label>
                    <span className="text-[10px] font-mono text-white/45">{pushModalTitle.length} chars</span>
                  </div>
                  <input
                    type="text"
                    value={pushModalTitle}
                    onChange={(e) => setPushModalTitle(e.target.value)}
                    disabled={pushModalSending}
                    className="w-full px-3 py-2 rounded-xl bg-[#0b101b] border border-white/15 text-xs text-white focus:outline-none focus:border-indigo-400"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-white/75">Mensagem (Corpo)</label>
                    <span className="text-[10px] font-mono text-white/45">{pushModalBody.length} chars</span>
                  </div>
                  <textarea
                    rows={3}
                    value={pushModalBody}
                    onChange={(e) => setPushModalBody(e.target.value)}
                    disabled={pushModalSending}
                    className="w-full px-3 py-2 rounded-xl bg-[#0b101b] border border-white/15 text-xs text-white focus:outline-none focus:border-indigo-400 resize-none"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-white/10 bg-white/[0.02] flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={pushModalSending}
                  onClick={() => setPushModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-white/75 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={pushModalSending || !pushModalTitle.trim() || !pushModalBody.trim()}
                  onClick={() =>
                    handleDispatchItem(pushModalItem, true, {
                      customTitle: pushModalTitle.trim(),
                      customBody: pushModalBody.trim(),
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-indigo-500/20 disabled:opacity-40 cursor-pointer"
                >
                  {pushModalSending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Publicando & Disparando...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      {alreadyPub ? 'Confirmar e Enviar Push' : 'Publicar e Enviar Push'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
