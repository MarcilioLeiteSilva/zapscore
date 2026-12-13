"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Newspaper, 
  Video, 
  Trophy, 
  Plus, 
  Trash2, 
  Edit2, 
  Play, 
  X, 
  Loader2, 
  ExternalLink, 
  RefreshCw,
  Search,
  Smartphone
} from "lucide-react";
import { useParams } from "next/navigation";
import { ECOSYSTEM_MODULES, LeagueConfig } from "../../registry";

const API_URL = "https://zapscore-zapscore-api.gtalg3.easypanel.host";

interface NewsItem {
  id: string;
  title: string;
  description?: string;
  source?: string;
  url?: string;
  externalUrl?: string;
  imageUrl?: string;
  publishedAt?: string;
  leagueId?: string;
  isDraft?: boolean;
  status?: string;
}

interface VideoItem {
  id: string;
  title: string;
  duration?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  leagueId?: string;
  isDraft?: boolean;
  status?: string;
}

interface ScorerItem {
  id?: string;
  rank: number;
  playerName?: string;
  playerPhoto?: string;
  teamName?: string;
  teamLogo?: string;
  goals: number;
  assists?: number;
  player?: {
    id?: number;
    name?: string;
    photo?: string;
  };
  team?: {
    id?: number;
    name?: string;
    logo?: string;
  };
}

const BRASFUT_PRIMARY_LEAGUE: Record<number, number> = { 1001: 71, 1002: 13, 1003: 2, 1004: 74 };

export default function BrasfutAppDetailPage() {
  const params = useParams();
  const appIdStr = (params?.id as string) || "1001";
  const appIdNum = parseInt(appIdStr, 10);

  // Informações do App no Módulo Brasfut
  const brasfutModule = ECOSYSTEM_MODULES.find((m) => m.id === "brasfut");
  const appInfo: LeagueConfig | undefined = brasfutModule?.leagues.find(
    (l) => l.id === appIdNum || l.slug === appIdStr
  );

  const appName = appInfo?.name || "Brasfut";
  const primaryLeagueId = BRASFUT_PRIMARY_LEAGUE[appInfo?.id || appIdNum] || 71;
  const appFlag = appInfo?.flag || "⚡";
  const appCategory = appInfo?.country || "App Mobile Brasfut";

  // Estado da Aba Ativa: 'noticias' | 'videos' | 'artilharia'
  const [activeTab, setActiveTab] = useState<"noticias" | "videos" | "artilharia">("noticias");

  // Estados de Dados
  const [news, setNews] = useState<NewsItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [scorers, setScorers] = useState<ScorerItem[]>([]);
  
  // Loading states
  const [loadingNews, setLoadingNews] = useState(false);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [loadingScorers, setLoadingScorers] = useState(false);

  // Busca e Filtros gerais
  const [searchQuery, setSearchQuery] = useState("");

  // Modais de Vídeo
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [currentVideoId, setCurrentVideoId] = useState<string | null>(null);
  const [videoFormData, setVideoFormData] = useState({
    title: "",
    duration: "",
    videoUrl: "",
    thumbnailUrl: "",
  });
  const [submittingVideo, setSubmittingVideo] = useState(false);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  // Modais de Notícia
  const [isNewsModalOpen, setIsNewsModalOpen] = useState(false);
  const [currentNewsId, setCurrentNewsId] = useState<string | null>(null);
  const [newsFormData, setNewsFormData] = useState({
    title: "",
    description: "",
    source: "",
    url: "",
    imageUrl: "",
  });
  const [submittingNews, setSubmittingNews] = useState(false);

  // Modais de Artilharia
  const [isScorerModalOpen, setIsScorerModalOpen] = useState(false);
  const [currentScorerId, setCurrentScorerId] = useState<string | null>(null);
  const [scorerFormData, setScorerFormData] = useState({
    rank: 1,
    playerName: "",
    playerPhoto: "",
    teamName: "",
    teamLogo: "",
    goals: 0,
  });
  const [submittingScorer, setSubmittingScorer] = useState(false);

  // Efeito inicial
  useEffect(() => {
    fetchNews();
    fetchVideos();
    fetchScorers();
  }, [appIdStr]);

  // Carregar Notícias
  const fetchNews = async () => {
    try {
      setLoadingNews(true);
      const res = await fetch(`${API_URL}/news?limit=100&includeDrafts=true`);
      if (res.ok) {
        const data = await res.json();
        setNews(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error("Erro ao buscar notícias:", e);
    } finally {
      setLoadingNews(false);
    }
  };

  // Carregar Vídeos
  const fetchVideos = async () => {
    try {
      setLoadingVideos(true);
      const res = await fetch(`${API_URL}/videos?limit=100&includeDrafts=true`);
      if (res.ok) {
        const data = await res.json();
        setVideos(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error("Erro ao buscar vídeos:", e);
    } finally {
      setLoadingVideos(false);
    }
  };

  // Carregar Artilharia (Série A 71 padrão ou artilharia geral)
  const fetchScorers = async () => {
    try {
      setLoadingScorers(true);
      const res = await fetch(`${API_URL}/competitions/${primaryLeagueId}/scorers?season=2026`);
      if (res.ok) {
        const data = await res.json();
        setScorers(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error("Erro ao buscar artilharia:", e);
    } finally {
      setLoadingScorers(false);
    }
  };

  // --- HANDLERS DE VÍDEO ---
  const openVideoModal = (item: VideoItem | null = null) => {
    if (item) {
      setCurrentVideoId(item.id);
      setVideoFormData({
        title: item.title,
        duration: item.duration || "",
        videoUrl: item.videoUrl,
        thumbnailUrl: item.thumbnailUrl || "",
      });
    } else {
      setCurrentVideoId(null);
      setVideoFormData({ title: "", duration: "", videoUrl: "", thumbnailUrl: "" });
    }
    setIsVideoModalOpen(true);
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingVideo(true);
    try {
      const url = currentVideoId ? `${API_URL}/videos/${currentVideoId}` : `${API_URL}/videos`;
      const method = currentVideoId ? "PUT" : "POST";
      const payload = {
        ...videoFormData,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsVideoModalOpen(false);
        fetchVideos();
      } else {
        alert("Erro ao salvar vídeo na API.");
      }
    } catch (e) {
      alert("Erro de conexão com a API.");
    } finally {
      setSubmittingVideo(false);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    if (!confirm("Tem certeza que deseja remover este vídeo do app?")) return;
    try {
      await fetch(`${API_URL}/videos/${id}`, { method: "DELETE" });
      fetchVideos();
    } catch (e) {
      alert("Erro ao excluir vídeo.");
    }
  };

  const handleToggleVideoStatus = async (item: VideoItem) => {
    const newStatus = item.isDraft ? "published" : "draft";
    try {
      const res = await fetch(`${API_URL}/videos/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === item.id
              ? { ...v, isDraft: newStatus === "draft", status: newStatus }
              : v
          )
        );
      }
    } catch (e) {
      alert("Erro ao alterar status do vídeo.");
    }
  };

  // --- HANDLERS DE NOTÍCIA ---
  const openNewsModal = (item: NewsItem | null = null) => {
    if (item) {
      setCurrentNewsId(item.id);
      setNewsFormData({
        title: item.title || "",
        description: item.description || item.title || "",
        source: item.source || "",
        url: item.url || item.externalUrl || "",
        imageUrl: item.imageUrl || "",
      });
    } else {
      setCurrentNewsId(null);
      setNewsFormData({ title: "", description: "", source: "ZapScore", url: "", imageUrl: "" });
    }
    setIsNewsModalOpen(true);
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingNews(true);
    try {
      const url = currentNewsId ? `${API_URL}/news/${currentNewsId}` : `${API_URL}/news`;
      const method = currentNewsId ? "PUT" : "POST";
      const payload = {
        title: newsFormData.title,
        description: newsFormData.description || newsFormData.title,
        source: newsFormData.source || "ZapScore",
        imageUrl: newsFormData.imageUrl || null,
        externalUrl: newsFormData.url || null,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsNewsModalOpen(false);
        fetchNews();
      } else {
        alert("Erro ao salvar notícia na API.");
      }
    } catch (e) {
      alert("Erro de conexão com a API.");
    } finally {
      setSubmittingNews(false);
    }
  };

  const handleDeleteNews = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta notícia?")) return;
    try {
      await fetch(`${API_URL}/news/${id}`, { method: "DELETE" });
      fetchNews();
    } catch (e) {
      alert("Erro ao excluir notícia.");
    }
  };

  const handleToggleNewsStatus = async (item: NewsItem) => {
    const newStatus = item.isDraft ? "published" : "draft";
    try {
      const res = await fetch(`${API_URL}/news/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setNews((prev) =>
          prev.map((n) =>
            n.id === item.id
              ? { ...n, isDraft: newStatus === "draft", status: newStatus }
              : n
          )
        );
      }
    } catch (e) {
      alert("Erro ao alterar status da notícia.");
    }
  };

  // --- HANDLERS DE ARTILHARIA ---
  const openScorerModal = (item: ScorerItem | null = null) => {
    if (item) {
      setCurrentScorerId(item.id || null);
      setScorerFormData({
        rank: item.rank ?? 1,
        playerName: item.playerName || item.player?.name || "",
        playerPhoto: item.playerPhoto || item.player?.photo || "",
        teamName: item.teamName || item.team?.name || "",
        teamLogo: item.teamLogo || item.team?.logo || "",
        goals: item.goals ?? 0,
      });
    } else {
      setCurrentScorerId(null);
      setScorerFormData({
        rank: scorers.length + 1,
        playerName: "",
        playerPhoto: "",
        teamName: "",
        teamLogo: "",
        goals: 0,
      });
    }
    setIsScorerModalOpen(true);
  };

  const handleSaveScorer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingScorer(true);
    try {
      const url = currentScorerId
        ? `${API_URL}/competitions/scorers/${currentScorerId}`
        : `${API_URL}/competitions/scorers`;
      const method = currentScorerId ? "PUT" : "POST";
      const payload = {
        rank: Number(scorerFormData.rank),
        playerName: scorerFormData.playerName,
        playerPhoto: scorerFormData.playerPhoto || null,
        teamName: scorerFormData.teamName,
        teamLogo: scorerFormData.teamLogo || null,
        goals: Number(scorerFormData.goals),
        leagueId: String(primaryLeagueId),
        season: 2026,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsScorerModalOpen(false);
        fetchScorers();
      } else {
        alert("Erro ao salvar artilheiro na API.");
      }
    } catch (e) {
      alert("Erro de conexão com a API.");
    } finally {
      setSubmittingScorer(false);
    }
  };

  const handleDeleteScorer = async (id?: string) => {
    if (!id) return;
    if (!confirm("Tem certeza que deseja remover este artilheiro?")) return;
    try {
      const res = await fetch(`${API_URL}/competitions/scorers/${id}`, { method: "DELETE" });
      if (res.ok) fetchScorers();
    } catch (e) {
      alert("Erro ao excluir artilheiro.");
    }
  };

  // Filtros locais
  const filteredNews = news.filter((n) =>
    (n.title || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredVideos = videos.filter((v) =>
    (v.title || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredScorers = scorers.filter((s) => {
    const pName = s.playerName || s.player?.name || "";
    const tName = s.teamName || s.team?.name || "";
    const q = searchQuery.toLowerCase();
    return pName.toLowerCase().includes(q) || tName.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-[30px]" style={{ fontFamily: "var(--font-outfit)" }}>
      {/* Topo / Voltar */}
      <div className="flex items-center gap-4">
        <Link
          href="/adminpanel/brasfut"
          className="p-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-white transition-all border border-[var(--border)]"
        >
          <ArrowLeft size={20} />
        </Link>
        <span className="text-xs text-[var(--text-muted)] font-semibold uppercase tracking-wider">
          Módulo Brasfut / {appName}
        </span>
      </div>

      {/* Header do App */}
      <div className="card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-4xl shrink-0 shadow-lg">
            {appFlag}
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-4xl font-black text-white">{appName}</h1>
              <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-[var(--surface-hover)] text-emerald-400 border border-emerald-500/30">
                APP ID: {appIdStr}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1 font-medium">
              Categoria: <strong className="text-white">{appCategory}</strong> • Governança de Notícias, Vídeos e Artilharia
            </p>
          </div>
        </div>

        {/* Estatísticas resumidas do App */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-center">
            <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase">Notícias</p>
            <p className="text-lg font-black text-white">{news.length}</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-center">
            <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase">Vídeos</p>
            <p className="text-lg font-black text-red-400">{videos.length}</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-center">
            <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase">Artilharia</p>
            <p className="text-lg font-black text-amber-400">{scorers.length}</p>
          </div>
        </div>
      </div>

      {/* Navegação por Abas + Barra de Pesquisa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
          <button
            onClick={() => setActiveTab("noticias")}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
              activeTab === "noticias"
                ? "bg-[var(--primary)] text-black shadow-lg"
                : "bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-white border border-[var(--border)]"
            }`}
          >
            <Newspaper size={18} />
            <span>Notícias</span>
            <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-black/20 font-mono">
              {news.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("videos")}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
              activeTab === "videos"
                ? "bg-red-600 text-white shadow-lg shadow-red-600/20"
                : "bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-white border border-[var(--border)]"
            }`}
          >
            <Video size={18} />
            <span>Vídeos & Highlights</span>
            <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-black/20 font-mono">
              {videos.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("artilharia")}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
              activeTab === "artilharia"
                ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
                : "bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-white border border-[var(--border)]"
            }`}
          >
            <Trophy size={18} />
            <span>Artilharia</span>
            <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-black/20 font-mono">
              {scorers.length}
            </span>
          </button>
        </div>

        {/* Input de Pesquisa */}
        <div className="relative min-w-[240px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar nesta aba..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      {/* --- ABA NOTÍCIAS --- */}
      {activeTab === "noticias" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Newspaper size={20} className="text-[var(--primary)]" />
                <span>Notícias de {appName}</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Notícias integradas e disponíveis no aplicativo mobile
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={fetchNews}
                className="p-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-white border border-[var(--border)] transition-all"
                title="Atualizar Notícias"
              >
                <RefreshCw size={18} className={loadingNews ? "animate-spin" : ""} />
              </button>
              <button
                onClick={() => openNewsModal()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-black font-bold text-xs hover:opacity-90 transition-all shadow-md"
              >
                <Plus size={16} />
                <span>Nova Notícia</span>
              </button>
            </div>
          </div>

          {loadingNews ? (
            <div className="flex justify-center p-12">
              <Loader2 className="animate-spin text-[var(--primary)]" size={32} />
            </div>
          ) : filteredNews.length === 0 ? (
            <div className="card p-12 text-center text-[var(--text-muted)]">
              Nenhuma notícia encontrada. Clique em "Nova Notícia" para adicionar.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredNews.map((item) => (
                <div key={item.id} className="card p-4 flex flex-col justify-between group hover:border-[var(--primary)] transition-all">
                  <div>
                    {item.imageUrl ? (
                      <div className="w-full h-40 rounded-xl overflow-hidden mb-3 relative bg-[var(--surface-hover)]">
                        <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-bold text-white uppercase backdrop-blur-sm">
                          {item.source || "ZapScore"}
                        </span>
                      </div>
                    ) : (
                      <div className="w-full h-40 rounded-xl bg-[var(--surface-hover)] flex items-center justify-center text-[var(--text-muted)] mb-3">
                        <Newspaper size={32} className="opacity-30" />
                      </div>
                    )}
                    <h3 className="font-bold text-sm text-white line-clamp-2 leading-tight group-hover:text-[var(--primary)] transition-colors">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-3 mt-2 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 mt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                    <button
                      onClick={() => handleToggleNewsStatus(item)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        item.isDraft
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      }`}
                    >
                      {item.isDraft ? "RASCUNHO" : "PUBLICADO"}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openNewsModal(item)}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-white"
                        title="Editar Notícia"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteNews(item.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400"
                        title="Excluir Notícia"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --- ABA VÍDEOS --- */}
      {activeTab === "videos" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Video size={20} className="text-red-500" />
                <span>Vídeos & Highlights de {appName}</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Vídeos e melhores momentos para os torcedores do app
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={fetchVideos}
                className="p-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-white border border-[var(--border)] transition-all"
                title="Atualizar Vídeos"
              >
                <RefreshCw size={18} className={loadingVideos ? "animate-spin" : ""} />
              </button>
              <button
                onClick={() => openVideoModal()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 transition-all shadow-md"
              >
                <Plus size={16} />
                <span>Novo Vídeo</span>
              </button>
            </div>
          </div>

          {loadingVideos ? (
            <div className="flex justify-center p-12">
              <Loader2 className="animate-spin text-red-500" size={32} />
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="card p-12 text-center text-[var(--text-muted)]">
              Nenhum vídeo cadastrado. Clique em "Novo Vídeo" para adicionar URLs do YouTube.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((item) => (
                <div key={item.id} className="card p-4 flex flex-col justify-between group hover:border-red-500/40 transition-all">
                  <div>
                    <div 
                      className="w-full h-44 rounded-xl overflow-hidden mb-3 relative bg-[var(--surface-hover)] cursor-pointer"
                      onClick={() => setPreviewVideoUrl(item.videoUrl)}
                    >
                      {item.thumbnailUrl ? (
                        <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Video size={36} className="text-[var(--text-muted)]" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center text-white shadow-lg">
                          <Play size={20} className="ml-1" fill="white" />
                        </div>
                      </div>
                      {item.duration && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono font-bold text-white">
                          {item.duration}
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-sm text-white line-clamp-2 leading-tight group-hover:text-red-400 transition-colors">
                      {item.title}
                    </h3>
                  </div>

                  <div className="pt-3 mt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                    <button
                      onClick={() => handleToggleVideoStatus(item)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        item.isDraft
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      }`}
                    >
                      {item.isDraft ? "RASCUNHO" : "PUBLICADO"}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openVideoModal(item)}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-white"
                        title="Editar Vídeo"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteVideo(item.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400"
                        title="Excluir Vídeo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --- ABA ARTILHARIA --- */}
      {activeTab === "artilharia" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Trophy size={20} className="text-amber-400" />
                <span>Ranking de Artilharia</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Maiores goleadores integrados para exibição no aplicativo {appName}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={fetchScorers}
                className="p-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-white border border-[var(--border)] transition-all"
                title="Sincronizar Artilharia"
              >
                <RefreshCw size={18} className={loadingScorers ? "animate-spin" : ""} />
              </button>
              <button
                onClick={() => openScorerModal()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-black font-bold text-xs hover:opacity-90 transition-all shadow-md"
              >
                <Plus size={16} />
                <span>Adicionar Artilheiro</span>
              </button>
            </div>
          </div>

          {loadingScorers ? (
            <div className="flex justify-center p-12">
              <Loader2 className="animate-spin text-amber-500" size={32} />
            </div>
          ) : filteredScorers.length === 0 ? (
            <div className="card p-12 text-center text-[var(--text-muted)]">
              Nenhum artilheiro cadastrado. Clique em "Adicionar Artilheiro" ou sincronize com a API Central.
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--surface-hover)] border-b border-[var(--border)] text-[var(--text-muted)] uppercase font-mono">
                    <tr>
                      <th className="py-3 px-4 w-16 text-center">Rank</th>
                      <th className="py-3 px-4">Jogador</th>
                      <th className="py-3 px-4">Clube</th>
                      <th className="py-3 px-4 text-center">Gols</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filteredScorers.map((scorer, idx) => {
                      const pName = scorer.playerName || scorer.player?.name || "Jogador Desconhecido";
                      const pPhoto = scorer.playerPhoto || scorer.player?.photo;
                      const tName = scorer.teamName || scorer.team?.name || "Clube";
                      const tLogo = scorer.teamLogo || scorer.team?.logo;

                      return (
                        <tr key={scorer.id || idx} className="hover:bg-[var(--surface-hover)] transition-colors">
                          <td className="py-3 px-4 text-center font-bold text-white font-mono">
                            {scorer.rank || idx + 1}º
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              {pPhoto ? (
                                <img src={pPhoto} alt={pName} className="w-8 h-8 rounded-full object-cover border border-[var(--border)]" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-xs font-bold text-white">
                                  {pName.charAt(0)}
                                </div>
                              )}
                              <span className="font-bold text-white">{pName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              {tLogo && <img src={tLogo} alt={tName} className="w-5 h-5 object-contain" />}
                              <span className="text-[var(--text-muted)]">{tName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center font-black text-amber-400 font-mono text-sm">
                            {scorer.goals}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => openScorerModal(scorer)}
                                className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-white"
                                title="Editar"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                onClick={() => handleDeleteScorer(scorer.id)}
                                className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400"
                                title="Excluir"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- MODAL DE NOTÍCIA --- */}
      {isNewsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-lg p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[var(--border)]">
              <h3 className="font-bold text-lg text-white">
                {currentNewsId ? "Editar Notícia" : "Adicionar Nova Notícia"}
              </h3>
              <button onClick={() => setIsNewsModalOpen(false)} className="text-[var(--text-muted)] hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveNews} className="space-y-4 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Título *</label>
                <input
                  type="text"
                  required
                  value={newsFormData.title}
                  onChange={(e) => setNewsFormData({ ...newsFormData, title: e.target.value })}
                  placeholder="Ex: Reforço confirmado para o time..."
                  className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Descrição / Resumo</label>
                <textarea
                  rows={3}
                  value={newsFormData.description}
                  onChange={(e) => setNewsFormData({ ...newsFormData, description: e.target.value })}
                  placeholder="Breve resumo da matéria..."
                  className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Fonte</label>
                  <input
                    type="text"
                    value={newsFormData.source}
                    onChange={(e) => setNewsFormData({ ...newsFormData, source: e.target.value })}
                    placeholder="Ex: ge.globo, UOL, ZapScore"
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">URL de Imagem</label>
                  <input
                    type="url"
                    value={newsFormData.imageUrl}
                    onChange={(e) => setNewsFormData({ ...newsFormData, imageUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Link da Matéria Completa</label>
                <input
                  type="url"
                  value={newsFormData.url}
                  onChange={(e) => setNewsFormData({ ...newsFormData, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsNewsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] text-white hover:bg-[var(--border)] font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingNews}
                  className="px-5 py-2 rounded-xl bg-[var(--primary)] text-black font-bold flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
                >
                  {submittingNews && <Loader2 size={16} className="animate-spin" />}
                  <span>Salvar Notícia</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL DE VÍDEO --- */}
      {isVideoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-lg p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[var(--border)]">
              <h3 className="font-bold text-lg text-white">
                {currentVideoId ? "Editar Vídeo" : "Adicionar Novo Vídeo"}
              </h3>
              <button onClick={() => setIsVideoModalOpen(false)} className="text-[var(--text-muted)] hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveVideo} className="space-y-4 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">Título *</label>
                <input
                  type="text"
                  required
                  value={videoFormData.title}
                  onChange={(e) => setVideoFormData({ ...videoFormData, title: e.target.value })}
                  placeholder="Ex: Melhores Momentos: Time A 2x1 Time B"
                  className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-[var(--text-muted)] mb-1 font-semibold">URL do Vídeo (YouTube) *</label>
                <input
                  type="url"
                  required
                  value={videoFormData.videoUrl}
                  onChange={(e) => setVideoFormData({ ...videoFormData, videoUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Duração</label>
                  <input
                    type="text"
                    value={videoFormData.duration}
                    onChange={(e) => setVideoFormData({ ...videoFormData, duration: e.target.value })}
                    placeholder="Ex: 03:45"
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Thumbnail URL</label>
                  <input
                    type="url"
                    value={videoFormData.thumbnailUrl}
                    onChange={(e) => setVideoFormData({ ...videoFormData, thumbnailUrl: e.target.value })}
                    placeholder="https://img.youtube.com/..."
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsVideoModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] text-white hover:bg-[var(--border)] font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingVideo}
                  className="px-5 py-2 rounded-xl bg-red-600 text-white font-bold flex items-center gap-2 hover:bg-red-700 disabled:opacity-50"
                >
                  {submittingVideo && <Loader2 size={16} className="animate-spin" />}
                  <span>Salvar Vídeo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL DE ARTILHARIA --- */}
      {isScorerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-lg p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[var(--border)]">
              <h3 className="font-bold text-lg text-white">
                {currentScorerId ? "Editar Artilheiro" : "Adicionar Artilheiro"}
              </h3>
              <button onClick={() => setIsScorerModalOpen(false)} className="text-[var(--text-muted)] hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveScorer} className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Posição / Rank *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={scorerFormData.rank}
                    onChange={(e) => setScorerFormData({ ...scorerFormData, rank: parseInt(e.target.value, 10) || 1 })}
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Nome do Jogador *</label>
                  <input
                    type="text"
                    required
                    value={scorerFormData.playerName}
                    onChange={(e) => setScorerFormData({ ...scorerFormData, playerName: e.target.value })}
                    placeholder="Ex: Pedro, Cano, etc."
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Clube / Time *</label>
                  <input
                    type="text"
                    required
                    value={scorerFormData.teamName}
                    onChange={(e) => setScorerFormData({ ...scorerFormData, teamName: e.target.value })}
                    placeholder="Ex: Flamengo"
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Gols Marcados *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={scorerFormData.goals}
                    onChange={(e) => setScorerFormData({ ...scorerFormData, goals: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Foto do Jogador (URL)</label>
                  <input
                    type="url"
                    value={scorerFormData.playerPhoto}
                    onChange={(e) => setScorerFormData({ ...scorerFormData, playerPhoto: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1 font-semibold">Escudo do Time (URL)</label>
                  <input
                    type="url"
                    value={scorerFormData.teamLogo}
                    onChange={(e) => setScorerFormData({ ...scorerFormData, teamLogo: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl p-3 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsScorerModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] text-white hover:bg-[var(--border)] font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingScorer}
                  className="px-5 py-2 rounded-xl bg-amber-500 text-black font-bold flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
                >
                  {submittingScorer && <Loader2 size={16} className="animate-spin" />}
                  <span>Salvar Artilheiro</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL PLAYER DE VÍDEO --- */}
      {previewVideoUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-4xl space-y-4">
            <div className="flex justify-between items-center text-white">
              <span className="text-sm font-bold flex items-center gap-2">
                <Play size={16} className="text-red-500" />
                <span>Player de Vídeo</span>
              </span>
              <button 
                onClick={() => setPreviewVideoUrl(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-all text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-[var(--border)] shadow-2xl">
              <iframe
                src={
                  previewVideoUrl.includes("youtube.com/watch?v=")
                    ? previewVideoUrl.replace("watch?v=", "embed/")
                    : previewVideoUrl.includes("youtu.be/")
                    ? previewVideoUrl.replace("youtu.be/", "www.youtube.com/embed/")
                    : previewVideoUrl
                }
                title="Preview Vídeo"
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
