import crypto from 'crypto';

const API_URL = 'https://zapscore-zapscore-api.gtalg3.easypanel.host';

const PB_URL =
  process.env.POCKETBASE_PUBLISHER_URL ||
  process.env.POCKETBASE_LINEUPS_URL ||
  'https://zapscore-pocketbase-multiapkagent.gtalg3.easypanel.host';

const PB_EMAIL =
  process.env.POCKETBASE_PUBLISHER_EMAIL ||
  process.env.POCKETBASE_LINEUPS_EMAIL ||
  'prolaser2005@hotmail.com';

const PB_PASSWORD =
  process.env.POCKETBASE_PUBLISHER_PASSWORD ||
  process.env.POCKETBASE_LINEUPS_PASSWORD ||
  'Cascavel@#01';

export interface PublisherSourceRecord {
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
  created?: string;
  updated?: string;
}

export interface PublisherQueueRecord {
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
  published_news_id: string;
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
  updated?: string;
}

export function computeContentHash(rawUrl: string): string {
  const canon = canonicalizeArticleUrl(rawUrl);
  const digest = crypto.createHash('sha256').update(canon).digest('hex').slice(0, 8).toUpperCase();
  return `N-${digest}`;
}

export function buildPushCode(leagueExternalId: number | string | undefined, contentHash: string): string {
  const day = getTodayBrt().replace(/-/g, '');
  const hashPart = contentHash.replace(/^N-/, '').slice(0, 6).toUpperCase();
  const lid = leagueExternalId ? String(leagueExternalId) : '0';
  return `PUSH-${day}-${lid}-${hashPart}`;
}

let cachedPbToken: string | null = null;
let cachedPbTokenExpiresAt = 0;

export function getTodayBrt(): string {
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
}

async function getPbToken(forceRefresh = false): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && cachedPbToken && now < cachedPbTokenExpiresAt - 60_000) {
    return cachedPbToken;
  }

  const res = await fetch(`${PB_URL}/api/collections/_superusers/auth-with-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity: PB_EMAIL, password: PB_PASSWORD }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Falha ao autenticar no PocketBase (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (!data?.token) {
    throw new Error('PocketBase não retornou token de autenticação.');
  }

  cachedPbToken = data.token;
  cachedPbTokenExpiresAt = now + 90 * 60 * 1000;
  return data.token;
}

export async function pbRequest<T = any>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = await getPbToken(false);
  const headers: Record<string, string> = {
    Authorization: token,
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${PB_URL}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (res.status === 401 && retryOn401) {
    await getPbToken(true);
    return pbRequest<T>(path, options, false);
  }

  if (res.status === 204) {
    return {} as T;
  }

  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    throw new Error(json?.message || `Erro PocketBase HTTP ${res.status}`);
  }

  return json as T;
}

export async function listPublisherSources(): Promise<PublisherSourceRecord[]> {
  const data = await pbRequest<{ items: PublisherSourceRecord[] }>(
    '/api/collections/publisher_sources/records?perPage=200&sort=league_name,name',
  );
  return data.items || [];
}

export async function listPendingQueue(): Promise<PublisherQueueRecord[]> {
  const filter = encodeURIComponent('status="pending"');
  const data = await pbRequest<{ items: PublisherQueueRecord[] }>(
    `/api/collections/publisher_queue/records?perPage=500&sort=-created&filter=${filter}`,
  );
  return (data.items || []).map((item) => ({
    ...item,
    content_hash: item.content_hash || computeContentHash(item.url),
    push_status: item.push_status || 'none',
  }));
}

export async function listRadarQueueWithTodayHistory(): Promise<PublisherQueueRecord[]> {
  const todayBrt = getTodayBrt();
  const filter = encodeURIComponent(
    `status="pending" || (status="published" && (cycle_date="${todayBrt}" || push_sent_at~"${todayBrt}" || updated>="${todayBrt} 00:00:00"))`,
  );
  const data = await pbRequest<{ items: PublisherQueueRecord[] }>(
    `/api/collections/publisher_queue/records?perPage=500&sort=-created&filter=${filter}`,
  );
  return (data.items || []).map((item) => ({
    ...item,
    content_hash: item.content_hash || computeContentHash(item.url),
    push_status: item.push_status || 'none',
  }));
}

async function listAllQueueRecords(): Promise<PublisherQueueRecord[]> {
  const data = await pbRequest<{ items: PublisherQueueRecord[] }>(
    '/api/collections/publisher_queue/records?perPage=500&sort=-created',
  );
  return data.items || [];
}

// ============================================================
// HTML / RSS PARSER & STRICT IMAGE EXTRACTOR
// ============================================================

const IMAGE_BLACKLIST = [
  'placeholder',
  'logo-ge',
  'favicon',
  'default-image',
  'spacer.gif',
  'pixel.gif',
  'blank.gif',
  'loading.gif',
  '1x1.',
  'gravatar.com/avatar',
  '/icons/',
  'apple-touch-icon',
];

const HOTLINK_BLOCKED_DOMAINS = ['trivela.com.br', 'media.trivela.com.br'];

const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
};

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .trim();
}

export function canonicalizeArticleUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'];
    for (const p of dropParams) {
      u.searchParams.delete(p);
    }
    return u.toString().replace(/\/$/, '');
  } catch {
    return raw.trim();
  }
}

function normalizeAndValidateImageUrl(raw: string | null | undefined, baseUrl: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let candidate = decodeHtmlEntities(raw).trim();
  if (!candidate || candidate.startsWith('data:')) return null;

  if (candidate.includes(' ') && candidate.includes(',')) {
    const parts = candidate
      .split(',')
      .map((p) => p.trim().split(/\s+/)[0])
      .filter(Boolean);
    candidate = parts[parts.length - 1] || candidate;
  } else if (candidate.includes(' ')) {
    candidate = candidate.split(/\s+/)[0];
  }

  let resolved: URL;
  try {
    resolved = new URL(candidate, baseUrl);
  } catch {
    return null;
  }

  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;

  const pathname = resolved.pathname.toLowerCase();
  const fullLower = resolved.toString().toLowerCase();

  if (!pathname || pathname === '/' || /\.(html?|ghtml|xhtml|php|aspx?|jsp)$/i.test(pathname)) {
    return null;
  }

  if (IMAGE_BLACKLIST.some((token) => fullLower.includes(token))) {
    return null;
  }

  const looksLikeImage =
    /\.(jpe?g|png|webp|avif|gif)(\?|$)/i.test(fullLower) ||
    fullLower.includes('glbimg.com') ||
    fullLower.includes('googleusercontent.com') ||
    fullLower.includes('/wp-content/uploads/') ||
    fullLower.includes('/uploads/') ||
    fullLower.includes('/images/') ||
    fullLower.includes('/img/') ||
    fullLower.includes('cloudinary.com') ||
    fullLower.includes('imgix.net') ||
    fullLower.includes('i.ytimg.com');

  if (!looksLikeImage) return null;

  let finalUrl = resolved.toString();
  if (HOTLINK_BLOCKED_DOMAINS.some((d) => finalUrl.toLowerCase().includes(d))) {
    finalUrl = `${API_URL}/news/proxy-image?url=${encodeURIComponent(finalUrl)}`;
  }

  return finalUrl;
}

function extractMetaContent(html: string, attrNames: string[]): string | null {
  for (const name of attrNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const r1 = new RegExp(
      `<meta[^>]+(?:property|name)\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']+)["']`,
      'i',
    );
    const m1 = html.match(r1);
    if (m1?.[1]) return decodeHtmlEntities(m1[1]);

    const r2 = new RegExp(
      `<meta[^>]+content\\s*=\\s*["']([^"']+)["'][^>]+(?:property|name)\\s*=\\s*["']${escaped}["']`,
      'i',
    );
    const m2 = html.match(r2);
    if (m2?.[1]) return decodeHtmlEntities(m2[1]);
  }
  return null;
}

function extractImageFromJsonLd(html: string, baseUrl: string): string | null {
  const scriptRegex = /<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const extractImageValue = (val: unknown): string | null => {
    if (!val) return null;
    if (typeof val === 'string') return normalizeAndValidateImageUrl(val, baseUrl);
    if (Array.isArray(val)) {
      for (const item of val) {
        const found = extractImageValue(item);
        if (found) return found;
      }
      return null;
    }
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const direct = extractImageValue(obj.url || obj.contentUrl);
      if (direct) return direct;
    }
    return null;
  };

  const walkForImageKey = (node: unknown): string | null => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = walkForImageKey(item);
        if (found) return found;
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    if (record.image) {
      const found = extractImageValue(record.image);
      if (found) return found;
    }
    if (record.thumbnailUrl) {
      const found = extractImageValue(record.thumbnailUrl);
      if (found) return found;
    }
    for (const [k, v] of Object.entries(record)) {
      if (k === 'publisher' || k === 'author' || k === 'logo') continue;
      if (v && typeof v === 'object') {
        const found = walkForImageKey(v);
        if (found) return found;
      }
    }
    return null;
  };

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const found = walkForImageKey(parsed);
      if (found) return found;
    } catch {
      // Ignora JSON-LD malformado
    }
  }
  return null;
}

function extractImageFromHtmlBody(html: string, baseUrl: string): string | null {
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i) || html.match(/<main[\s\S]*?<\/main>/i);
  const scope = articleMatch ? articleMatch[0] : html;
  const imgRegex = /<img[^>]+(?:data-src|data-lazy-src|data-original|srcset|src)\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRegex.exec(scope)) !== null) {
    const valid = normalizeAndValidateImageUrl(m[1], baseUrl);
    if (valid) return valid;
  }
  return null;
}

async function fetchWithTimeout(url: string, timeoutMs = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: FETCH_HEADERS,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function extractArticleMetadata(articleUrl: string): Promise<{
  url: string;
  title: string;
  description: string;
  source: string;
  imageUrl: string | null;
}> {
  const response = await fetchWithTimeout(articleUrl, 12000);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const finalUrl = canonicalizeArticleUrl(response.url || articleUrl);
  const html = await response.text();

  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    extractMetaContent(html, ['og:title', 'twitter:title']) ||
    (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1].replace(/\s+/g, ' ')) : '');

  const description =
    extractMetaContent(html, ['og:description', 'twitter:description', 'description']) || '';

  let source = extractMetaContent(html, ['og:site_name', 'application-name']) || '';
  if (!source) {
    try {
      source = new URL(finalUrl).hostname.replace(/^www\./, '');
    } catch {
      source = 'Portal';
    }
  }

  let imageUrl: string | null = null;
  const metaImg = extractMetaContent(html, [
    'og:image:secure_url',
    'og:image',
    'twitter:image',
    'twitter:image:src',
  ]);
  if (metaImg) {
    imageUrl = normalizeAndValidateImageUrl(metaImg, finalUrl);
  }
  if (!imageUrl) {
    imageUrl = extractImageFromJsonLd(html, finalUrl);
  }
  if (!imageUrl) {
    const linkImgMatch = html.match(
      /<link[^>]+rel\s*=\s*["'](?:image_src|preload)["'][^>]+href\s*=\s*["']([^"']+)["'][^>]*>/i,
    );
    if (linkImgMatch?.[1]) {
      imageUrl = normalizeAndValidateImageUrl(linkImgMatch[1], finalUrl);
    }
  }
  if (!imageUrl) {
    imageUrl = extractImageFromHtmlBody(html, finalUrl);
  }

  return {
    url: finalUrl,
    title: title.trim(),
    description: description.trim(),
    source: source.trim(),
    imageUrl,
  };
}

/**
 * Descobre somente URLs de matérias recentes a partir de uma página de índice/seção (ex.: ge.globo.com/ro/...)
 * ou de um feed RSS/Atom.
 */
export async function discoverArticleUrls(sourceUrl: string, maxCandidates = 20): Promise<string[]> {
  const response = await fetchWithTimeout(sourceUrl, 14000);
  if (!response.ok) {
    throw new Error(`O portal retornou HTTP ${response.status} ao ler a fonte.`);
  }

  const finalSourceUrl = response.url || sourceUrl;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const body = await response.text();
  const seen = new Set<string>();
  const results: string[] = [];

  const pushUnique = (candidate: string) => {
    const clean = canonicalizeArticleUrl(candidate);
    if (!clean || seen.has(clean)) return;
    if (clean === canonicalizeArticleUrl(finalSourceUrl)) return;
    seen.add(clean);
    results.push(clean);
  };

  // Caso 1: Feed RSS / Atom
  const looksLikeXml =
    contentType.includes('xml') ||
    contentType.includes('rss') ||
    body.trimStart().startsWith('<?xml') ||
    /<rss[\s>]/i.test(body.slice(0, 500)) ||
    /<feed[\s>]/i.test(body.slice(0, 500));

  if (looksLikeXml) {
    const itemRegex = /<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi;
    let itemMatch: RegExpExecArray | null;
    while ((itemMatch = itemRegex.exec(body)) !== null && results.length < maxCandidates) {
      const block = itemMatch[0];
      const linkMatch =
        block.match(/<link[^>]*>([^<]+)<\/link>/i) ||
        block.match(/<link[^>]+href\s*=\s*["']([^"']+)["']/i);
      if (linkMatch?.[1]) {
        const rawLink = decodeHtmlEntities(linkMatch[1]).trim();
        if (rawLink.startsWith('http://') || rawLink.startsWith('https://')) {
          pushUnique(rawLink);
        }
      }
    }
    return results;
  }

  // Caso 2: Página HTML de índice/seção (ex.: ge.globo.com/ro/futebol/campeonato-rondoniense/)
  const baseObj = new URL(finalSourceUrl);
  const baseHost = baseObj.hostname.replace(/^www\./, '').toLowerCase();
  const isGlobo = baseHost.endsWith('globo.com');

  const NON_ARTICLE_PATTERNS = [
    /\/(tag|tags|categoria|category|categories|author|autor|autores|page|pagina|search|busca|login|cadastro|assine|contato|sobre|expediente|privacidade|termos|politica|anuncie|tabela|classificacao|agenda|jogos|videos|podcasts?|ao-vivo|wp-admin|wp-content|wp-json|feed)(\/|$)/i,
    /\.(jpg|jpeg|png|gif|webp|svg|pdf|mp4|mp3|css|js|xml|ico)(\?|$)/i,
  ];

  const isLikelyArticleUrl = (resolved: URL): boolean => {
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return false;
    const host = resolved.hostname.replace(/^www\./, '').toLowerCase();
    const pathname = resolved.pathname;
    if (!pathname || pathname === '/') return false;

    // Mantém apenas links do mesmo domínio (ou subdomínio)
    if (host !== baseHost && !host.endsWith(`.${baseHost}`) && !baseHost.endsWith(`.${host}`)) {
      return false;
    }

    // Regras específicas de alta precisão para Globo / GE
    if (isGlobo) {
      return /\/noticia\/\d{4}\/\d{2}\/\d{2}\/.+\.ghtml$/i.test(pathname) || /\/noticia\/.+\.ghtml$/i.test(pathname);
    }

    if (NON_ARTICLE_PATTERNS.some((re) => re.test(pathname))) {
      return false;
    }

    const segments = pathname.split('/').filter(Boolean);
    const lastSeg = segments[segments.length - 1] || '';

    // Possui data no caminho (/2025/, /2026/, /2027/)
    if (/\/20[2-3]\d\//.test(pathname) && lastSeg.length >= 8) {
      return true;
    }

    // Caminho com /noticia(s)/ ou /materia/ ou /esporte(s)/ + slug com hífens
    if (/\/(noticias?|materias?|artigos?|futebol|esportes?)\//i.test(pathname) && (lastSeg.match(/-/g) || []).length >= 2) {
      return true;
    }

    // Slug longo típico de matéria WordPress/portal (mínimo 3 palavras separadas por hífen e >= 22 chars)
    if ((lastSeg.match(/-/g) || []).length >= 3 && lastSeg.length >= 22) {
      return true;
    }

    return false;
  };

  // Coleta links em ordem de aparição no HTML (matérias mais recentes ficam no topo)
  const hrefRegex = /<a\b[^>]+href\s*=\s*["']([^"'#]+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRegex.exec(body)) !== null && results.length < maxCandidates) {
    const rawHref = decodeHtmlEntities(m[1]).trim();
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:')) continue;
    try {
      const resolved = new URL(rawHref, finalSourceUrl);
      if (isLikelyArticleUrl(resolved)) {
        pushUnique(resolved.toString());
      }
    } catch {
      // URL inválida
    }
  }

  return results;
}

// ============================================================
// MOTOR DE CICLO DIÁRIO (AUTOMÁTICO + SOB DEMANDA)
// ============================================================

export interface CycleRunSummary {
  todayBrt: string;
  ranSources: number;
  skippedAlreadyRan: number;
  addedCount: number;
  cleanedOldCount: number;
  details: Array<{
    sourceId: string;
    sourceName: string;
    leagueName: string;
    discovered: number;
    added: number;
    error?: string;
  }>;
}

export async function runRadarCycle(options: {
  sourceId?: string;
  autoOnly?: boolean;
  force?: boolean;
} = {}): Promise<CycleRunSummary> {
  const todayBrt = getTodayBrt();
  const allSources = await listPublisherSources();

  const targetSources = allSources.filter((s) => {
    if (options.sourceId) return s.id === options.sourceId;
    return s.active !== false;
  });

  // Se autoOnly=true, pula fontes que já executaram hoje
  let skippedAlreadyRan = 0;
  const sourcesToRun = targetSources.filter((s) => {
    if (options.autoOnly && s.last_run_date === todayBrt) {
      skippedAlreadyRan++;
      return false;
    }
    return true;
  });

  if (sourcesToRun.length === 0) {
    return {
      todayBrt,
      ranSources: 0,
      skippedAlreadyRan,
      addedCount: 0,
      cleanedOldCount: 0,
      details: [],
    };
  }

  // 1. Limpeza silenciosa: remove registros já publicados/descartados com mais de 7 dias
  const allQueue = await listAllQueueRecords();
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let cleanedOldCount = 0;

  const knownQueueUrls = new Set<string>();
  const todayCountBySource = new Map<string, number>();

  for (const item of allQueue) {
    const createdMs = item.created ? Date.parse(item.created) : Date.now();
    if (item.status !== 'pending' && !Number.isNaN(createdMs) && createdMs < sevenDaysAgoMs) {
      try {
        await pbRequest(`/api/collections/publisher_queue/records/${item.id}`, { method: 'DELETE' });
        cleanedOldCount++;
        continue;
      } catch {
        // segue normalmente
      }
    }
    knownQueueUrls.add(canonicalizeArticleUrl(item.url));
    if (item.cycle_date === todayBrt && item.source_id) {
      todayCountBySource.set(item.source_id, (todayCountBySource.get(item.source_id) || 0) + 1);
    }
  }

  // 2. Carrega URLs já publicadas na ZapScore API para não sugerir notícias já no ar
  const publishedUrls = new Set<string>();
  try {
    const newsRes = await fetch(`${API_URL}/news?includeDrafts=true&limit=300`, { cache: 'no-store' });
    if (newsRes.ok) {
      const list = await newsRes.json();
      if (Array.isArray(list)) {
        for (const n of list) {
          if (n?.externalUrl) {
            publishedUrls.add(canonicalizeArticleUrl(n.externalUrl));
          }
        }
      }
    }
  } catch {
    // Segue mesmo se a API central oscilar
  }

  const details: CycleRunSummary['details'] = [];
  let totalAdded = 0;

  for (const source of sourcesToRun) {
    const limit = Math.max(1, Math.min(20, Number(source.daily_limit) || 3));
    const alreadyToday = todayCountBySource.get(source.id) || 0;
    const quotaRemaining = options.force ? limit : Math.max(0, limit - alreadyToday);

    if (quotaRemaining <= 0) {
      // Já atingiu o limite diário hoje
      await pbRequest(`/api/collections/publisher_sources/records/${source.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          last_scanned_at: new Date().toISOString(),
          last_run_date: todayBrt,
          last_error: '',
        }),
      }).catch(() => {});
      details.push({
        sourceId: source.id,
        sourceName: source.name,
        leagueName: source.league_name || '',
        discovered: 0,
        added: 0,
      });
      continue;
    }

    try {
      const candidateUrls = await discoverArticleUrls(source.url, 25);
      const freshUrls = candidateUrls.filter((u) => {
        const canon = canonicalizeArticleUrl(u);
        return !knownQueueUrls.has(canon) && !publishedUrls.has(canon);
      });

      const selectedUrls = freshUrls.slice(0, quotaRemaining);
      let addedForSource = 0;

      for (const articleUrl of selectedUrls) {
        try {
          const meta = await extractArticleMetadata(articleUrl);
          if (!meta.title) continue;

          const canonFinal = canonicalizeArticleUrl(meta.url || articleUrl);
          if (knownQueueUrls.has(canonFinal) || publishedUrls.has(canonFinal)) continue;

          await pbRequest('/api/collections/publisher_queue/records', {
            method: 'POST',
            body: JSON.stringify({
              source_id: source.id,
              source_name: meta.source || source.name,
              league_id: source.league_id,
              league_name: source.league_name || '',
              url: canonFinal,
              title: meta.title,
              description: meta.description || '',
              image_url: meta.imageUrl || '',
              status: 'pending',
              cycle_date: todayBrt,
              published_news_id: '',
              content_hash: computeContentHash(canonFinal),
              push_status: 'none',
            }),
          });

          knownQueueUrls.add(canonFinal);
          addedForSource++;
          totalAdded++;
        } catch {
          // Pula matéria individual que falhar sem interromper o ciclo
        }
      }

      await pbRequest(`/api/collections/publisher_sources/records/${source.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          last_scanned_at: new Date().toISOString(),
          last_run_date: todayBrt,
          last_error: '',
        }),
      }).catch(() => {});

      details.push({
        sourceId: source.id,
        sourceName: source.name,
        leagueName: source.league_name || '',
        discovered: candidateUrls.length,
        added: addedForSource,
      });
    } catch (err: any) {
      const errMsg = err?.message || 'Erro ao acessar a fonte';
      await pbRequest(`/api/collections/publisher_sources/records/${source.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          last_scanned_at: new Date().toISOString(),
          last_error: errMsg.slice(0, 300),
        }),
      }).catch(() => {});

      details.push({
        sourceId: source.id,
        sourceName: source.name,
        leagueName: source.league_name || '',
        discovered: 0,
        added: 0,
        error: errMsg,
      });
    }
  }

  return {
    todayBrt,
    ranSources: sourcesToRun.length,
    skippedAlreadyRan,
    addedCount: totalAdded,
    cleanedOldCount,
    details,
  };
}
