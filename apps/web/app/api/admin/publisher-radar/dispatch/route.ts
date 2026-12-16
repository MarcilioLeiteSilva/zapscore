import { NextRequest, NextResponse } from 'next/server';
import {
  buildPushCode,
  computeContentHash,
  pbRequest,
  PublisherQueueRecord,
} from '@/lib/publisher-radar';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://zapscore-zapscore-api.gtalg3.easypanel.host';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    const withPush = Boolean(body?.withPush);
    const customTitle = typeof body?.customTitle === 'string' ? body.customTitle.trim() : '';
    const customBody = typeof body?.customBody === 'string' ? body.customBody.trim() : '';
    const targetLeagueExternalId = body?.targetLeagueExternalId
      ? Number(body.targetLeagueExternalId)
      : undefined;
    const targetAppSlug = typeof body?.targetAppSlug === 'string' ? body.targetAppSlug.trim() : '';
    const targetAppName = typeof body?.targetAppName === 'string' ? body.targetAppName.trim() : '';

    if (!id) {
      return NextResponse.json({ error: 'ID do item na fila é obrigatório.' }, { status: 400 });
    }

    // 1. Buscar estado atual real no PocketBase (fonte única da verdade)
    const item = await pbRequest<PublisherQueueRecord>(
      `/api/collections/publisher_queue/records/${encodeURIComponent(id)}`,
    );
    if (!item || !item.id) {
      return NextResponse.json({ error: 'Notícia não encontrada na fila do Radar.' }, { status: 404 });
    }

    const contentHash = item.content_hash || computeContentHash(item.url);

    // 2. TRAVA ANTI-DUPLICIDADE (SERVIDOR)
    if (!withPush && item.status === 'published' && item.published_news_id) {
      return NextResponse.json(
        {
          error: `Esta notícia já foi publicada (#${item.published_news_id} • ${contentHash}).`,
          alreadyPublished: true,
          item,
        },
        { status: 409 },
      );
    }

    if (withPush) {
      if (item.push_status === 'sent' && item.push_code) {
        return NextResponse.json(
          {
            error: `Push já enviado anteriormente (${item.push_code}). Reenvio bloqueado para evitar duplicidade.`,
            duplicatePush: true,
            item,
          },
          { status: 409 },
        );
      }

      // Verifica se outro registro na fila com o mesmo content_hash já teve push enviado
      const dupFilter = encodeURIComponent(
        `content_hash="${contentHash}" && push_status="sent"`,
      );
      const dupCheck = await pbRequest<{ items: PublisherQueueRecord[] }>(
        `/api/collections/publisher_queue/records?perPage=1&filter=${dupFilter}`,
      ).catch(() => ({ items: [] }));

      if (dupCheck.items && dupCheck.items.length > 0) {
        const prev = dupCheck.items[0];
        return NextResponse.json(
          {
            error: `Esta matéria (${contentHash}) já teve push enviado em ${prev.push_code || prev.id}. Reenvio bloqueado.`,
            duplicatePush: true,
            item: prev,
          },
          { status: 409 },
        );
      }
    }

    // 3. PASSO 1 OBRIGATÓRIO — GARANTIR NOTÍCIA PUBLICADA ANTES DO PUSH
    let publishedRecord: any = null;
    let publishedNewsId = (item.published_news_id || '').trim();
    const alreadyHadPublishedNews = item.status === 'published' && publishedNewsId.length > 0;

    if (!alreadyHadPublishedNews) {
      const pubRes = await fetch(`${API_URL}/news/publish-from-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: item.url,
          leagueId: item.league_id || undefined,
          overrideTitle: item.title || undefined,
          overrideDescription: item.description || undefined,
        }),
      });

      if (pubRes.ok) {
        publishedRecord = await pubRes.json();
      } else {
        const fallbackRes = await fetch(`${API_URL}/news`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: item.title,
            description: item.description || '',
            source: item.source_name || 'Portal',
            imageUrl: item.image_url || null,
            externalUrl: item.url,
            leagueId: item.league_id || undefined,
            status: 'published',
            isDraft: false,
          }),
        });
        if (!fallbackRes.ok) {
          const errBody = await fallbackRes.json().catch(() => ({}));
          return NextResponse.json(
            { error: errBody?.message || 'Falha ao publicar notícia na API ZapScore.' },
            { status: 502 },
          );
        }
        publishedRecord = await fallbackRes.json();
      }

      publishedNewsId = String(publishedRecord?.id || '');
    } else {
      publishedRecord = {
        id: publishedNewsId,
        title: item.title,
        description: item.description,
        imageUrl: item.image_url,
        externalUrl: item.url,
        leagueId: item.league_id,
      };
    }

    // GARANTIA OBRIGATÓRIA DO AGENTE PUBLICADOR:
    // Promove a notícia de Rascunho para PUBLICADA (visível nos apps) ANTES de qualquer Push.
    if (!publishedNewsId) {
      return NextResponse.json(
        { error: 'ID da notícia não retornado pela API. Push cancelado para evitar link quebrado.' },
        { status: 502 },
      );
    }

    const publishPatchBody: Record<string, any> = {
      status: 'published',
      isDraft: false,
    };
    if (item.image_url && publishedRecord?.imageUrl !== item.image_url) {
      publishPatchBody.imageUrl = item.image_url;
    }

    const promoteRes = await fetch(`${API_URL}/news/${encodeURIComponent(publishedNewsId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(publishPatchBody),
    });

    if (!promoteRes.ok) {
      const promoteErr = await promoteRes.json().catch(() => ({}));
      return NextResponse.json(
        {
          error:
            promoteErr?.message ||
            `Falha ao liberar notícia #${publishedNewsId} como Publicada (HTTP ${promoteRes.status}). Push cancelado.`,
        },
        { status: 502 },
      );
    }

    const promotedRecord = await promoteRes.json().catch(() => null);
    if (promotedRecord && typeof promotedRecord === 'object') {
      publishedRecord = {
        ...publishedRecord,
        ...promotedRecord,
        status: 'published',
        isDraft: false,
      };
    } else {
      publishedRecord = {
        ...publishedRecord,
        ...(publishPatchBody.imageUrl ? { imageUrl: publishPatchBody.imageUrl } : {}),
        status: 'published',
        isDraft: false,
      };
    }

    // Persiste publicação imediatamente antes do push (garante consistência mesmo se o push falhar)
    let updatedItem = await pbRequest<PublisherQueueRecord>(
      `/api/collections/publisher_queue/records/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'published',
          published_news_id: publishedNewsId,
          content_hash: contentHash,
          push_status: item.push_status || 'none',
        }),
      },
    );

    if (!withPush) {
      return NextResponse.json({
        success: true,
        item: updatedItem,
        newsRecord: publishedRecord,
        publishedNewsId,
        contentHash,
        push: null,
      });
    }

    // 4. PASSO 2 — DISPARO DO RICH PUSH COM LEITURA REAL DE MÉTRICAS E ERROS
    const pushCode = buildPushCode(targetLeagueExternalId, contentHash);
    const finalPushTitle = customTitle || `📰 ${publishedRecord?.title || item.title}`;
    const finalPushBody =
      customBody ||
      publishedRecord?.description ||
      item.description ||
      'Confira os detalhes completos desta notícia no aplicativo.';
    const finalImageUrl = publishedRecord?.imageUrl || item.image_url || undefined;

    let pushStatus: 'sent' | 'failed' = 'failed';
    let sentCount = 0;
    let failedCount = 0;
    let totalSubscribers = 0;
    let pushTarget = targetAppName || targetAppSlug || item.league_name || '';
    let pushError = '';

    try {
      const pushRes = await fetch(`${API_URL}/notifications/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leagueId: targetLeagueExternalId,
          appSlug: targetAppSlug || undefined,
          title: finalPushTitle,
          body: finalPushBody,
          imageUrl: finalImageUrl,
          dataPayload: {
            type: 'news',
            id: publishedNewsId,
            league_id: String(targetLeagueExternalId || ''),
            app_slug: targetAppSlug || '',
            push_code: pushCode,
            content_hash: contentHash,
          },
        }),
      });

      const pushJson: any = await pushRes.json().catch(() => ({}));
      const details = pushJson?.details || {};

      totalSubscribers = Number(
        details.totalSubscribers ?? details.total ?? details.subscribers ?? 0,
      );
      sentCount = Number(details.sentCount ?? details.sent ?? 0);
      failedCount = Number(details.failedCount ?? details.failed ?? 0);

      if (pushJson?.target) {
        pushTarget = `${pushJson.target} (${pushJson.appSlug || targetAppSlug || 'app'})`;
      }

      const apiSucceeded = pushRes.ok && pushJson?.success === true;
      if (!apiSucceeded) {
        pushStatus = 'failed';
        pushError = String(
          pushJson?.error ||
            pushJson?.message ||
            details?.error ||
            `Erro HTTP ${pushRes.status} ao disparar broadcast.`,
        ).slice(0, 350);
      } else if (totalSubscribers > 0 && sentCount === 0 && failedCount > 0) {
        pushStatus = 'failed';
        pushError = `Falha FCM em todos os ${failedCount}/${totalSubscribers} aparelhos.`;
      } else {
        pushStatus = 'sent';
        if (totalSubscribers === 0) {
          pushError = '0 dispositivos inscritos neste app no PocketBase.';
        } else if (failedCount > 0) {
          pushError = `${failedCount} de ${totalSubscribers} falharam (tokens expirados/inválidos).`;
        }
      }
    } catch (pushErr: any) {
      pushStatus = 'failed';
      pushError = String(pushErr?.message || 'Timeout ou erro de rede ao chamar broadcast.').slice(0, 350);
    }

    const pushSentAt = new Date().toISOString();

    updatedItem = await pbRequest<PublisherQueueRecord>(
      `/api/collections/publisher_queue/records/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          push_code: pushCode,
          push_status: pushStatus,
          push_sent_at: pushSentAt,
          push_sent_count: sentCount,
          push_failed_count: failedCount,
          push_total_subscribers: totalSubscribers,
          push_target: pushTarget,
          push_error: pushError,
        }),
      },
    );

    return NextResponse.json({
      success: pushStatus === 'sent',
      item: updatedItem,
      newsRecord: publishedRecord,
      publishedNewsId,
      contentHash,
      push: {
        code: pushCode,
        status: pushStatus,
        sentAt: pushSentAt,
        sentCount,
        failedCount,
        totalSubscribers,
        target: pushTarget,
        error: pushError,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro interno ao processar publicação/push.' },
      { status: 500 },
    );
  }
}
