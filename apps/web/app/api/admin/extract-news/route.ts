import { NextRequest, NextResponse } from 'next/server';

const API_URL = 'https://zapscore-zapscore-api.gtalg3.easypanel.host';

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

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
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

function normalizeAndValidateImageUrl(raw: string | null | undefined, baseUrl: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let candidate = decodeHtmlEntities(raw).trim();
  if (!candidate || candidate.startsWith('data:')) return null;

  // Se for srcset ("url 800w, url2 1200w"), pega a última (maior resolução)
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

  // Rejeita URLs de página inicial ou páginas HTML (ex.: "https://ge.globo.com" ou ".ghtml")
  if (!pathname || pathname === '/' || /\.(html?|ghtml|xhtml|php|aspx?|jsp)$/i.test(pathname)) {
    return null;
  }

  // Rejeita ícones, favicons, placeholders e pixels de rastreamento
  if (IMAGE_BLACKLIST.some((token) => fullLower.includes(token))) {
    return null;
  }

  // Se for Thumbor com URL interna de imagem, preserva se válida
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

  if (!looksLikeImage) {
    return null;
  }

  let finalUrl = resolved.toString();
  if (HOTLINK_BLOCKED_DOMAINS.some((d) => finalUrl.toLowerCase().includes(d))) {
    finalUrl = `${API_URL}/news/proxy-image?url=${encodeURIComponent(finalUrl)}`;
  }

  return finalUrl;
}

function extractMetaContent(html: string, attrNames: string[]): string | null {
  for (const name of attrNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Ordem 1: property/name antes de content
    const r1 = new RegExp(
      `<meta[^>]+(?:property|name)\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']+)["']`,
      'i',
    );
    const m1 = html.match(r1);
    if (m1?.[1]) return decodeHtmlEntities(m1[1]);

    // Ordem 2: content antes de property/name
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
      // Dentro de um ImageObject, lê url / contentUrl
      const direct = extractImageValue(obj.url || obj.contentUrl);
      if (direct) return direct;
    }
    return null;
  };

  // Percorre o objeto JSON-LD olhando EXCLUSIVAMENTE chaves image / thumbnailUrl (nunca publisher.url ou url raiz!)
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
      // Ignora blocos JSON-LD malformados
    }
  }
  return null;
}

function extractImageFromHtmlBody(html: string, baseUrl: string): string | null {
  // Prioriza imagens dentro de <article> ou <main>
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';

    if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) {
      return NextResponse.json({ error: 'Informe uma URL válida (http:// ou https://).' }, { status: 400 });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    let response: Response;
    try {
      response = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      return NextResponse.json(
        { error: `O portal retornou HTTP ${response.status} ao tentar ler a URL.` },
        { status: 502 },
      );
    }

    const finalUrl = response.url || rawUrl;
    const html = await response.text();

    // 1. Título
    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title =
      extractMetaContent(html, ['og:title', 'twitter:title']) ||
      (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1].replace(/\s+/g, ' ')) : '');

    // 2. Descrição
    const description =
      extractMetaContent(html, ['og:description', 'twitter:description', 'description']) || '';

    // 3. Fonte
    let source = extractMetaContent(html, ['og:site_name', 'application-name']) || '';
    if (!source) {
      try {
        source = new URL(finalUrl).hostname.replace(/^www\./, '');
      } catch {
        source = 'Portal';
      }
    }

    // 4. Imagem com prioridade estrita: og:image / twitter:image -> JSON-LD image -> link image -> <img> do artigo
    let imageUrl: string | null = null;
    let imageSource = 'none';

    const metaImg = extractMetaContent(html, [
      'og:image:secure_url',
      'og:image',
      'twitter:image',
      'twitter:image:src',
    ]);
    if (metaImg) {
      imageUrl = normalizeAndValidateImageUrl(metaImg, finalUrl);
      if (imageUrl) imageSource = 'meta_og_twitter';
    }

    if (!imageUrl) {
      imageUrl = extractImageFromJsonLd(html, finalUrl);
      if (imageUrl) imageSource = 'json_ld_image';
    }

    if (!imageUrl) {
      const linkImgMatch = html.match(
        /<link[^>]+rel\s*=\s*["'](?:image_src|preload)["'][^>]+href\s*=\s*["']([^"']+)["'][^>]*>/i,
      );
      if (linkImgMatch?.[1]) {
        imageUrl = normalizeAndValidateImageUrl(linkImgMatch[1], finalUrl);
        if (imageUrl) imageSource = 'link_tag';
      }
    }

    if (!imageUrl) {
      imageUrl = extractImageFromHtmlBody(html, finalUrl);
      if (imageUrl) imageSource = 'article_img';
    }

    return NextResponse.json({
      success: true,
      url: finalUrl,
      title: title.trim(),
      description: description.trim(),
      source: source.trim(),
      imageUrl,
      imageSource,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao extrair metadados da notícia.' },
      { status: 500 },
    );
  }
}
