import { NextRequest, NextResponse } from 'next/server';
import { listPublisherSources, pbRequest } from '@/lib/publisher-radar';

export async function GET() {
  try {
    const items = await listPublisherSources();
    return NextResponse.json({ items });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao listar fontes do Publicador.' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const url = String(body?.url || '').trim();
    const league_id = String(body?.league_id || '').trim();
    const league_name = String(body?.league_name || '').trim();
    const daily_limit = Math.max(1, Math.min(20, Number(body?.daily_limit) || 3));
    const active = body?.active !== false;

    if (!name || !url || !league_id) {
      return NextResponse.json(
        { error: 'Informe nome da fonte, URL e competição.' },
        { status: 400 },
      );
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return NextResponse.json(
        { error: 'A URL da fonte deve começar com http:// ou https://.' },
        { status: 400 },
      );
    }

    const record = await pbRequest('/api/collections/publisher_sources/records', {
      method: 'POST',
      body: JSON.stringify({
        name,
        url,
        league_id,
        league_name,
        daily_limit,
        active,
        last_scanned_at: '',
        last_run_date: '',
        last_error: '',
      }),
    });

    return NextResponse.json({ item: record }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao cadastrar fonte no PocketBase.' },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'ID da fonte é obrigatório.' }, { status: 400 });
    }

    const patch: Record<string, any> = {};
    if (typeof body.name === 'string') patch.name = body.name.trim();
    if (typeof body.url === 'string') patch.url = body.url.trim();
    if (typeof body.league_id === 'string') patch.league_id = body.league_id.trim();
    if (typeof body.league_name === 'string') patch.league_name = body.league_name.trim();
    if (body.daily_limit !== undefined) {
      patch.daily_limit = Math.max(1, Math.min(20, Number(body.daily_limit) || 3));
    }
    if (typeof body.active === 'boolean') patch.active = body.active;

    const record = await pbRequest(`/api/collections/publisher_sources/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });

    return NextResponse.json({ item: record });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao atualizar fonte.' },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'ID da fonte é obrigatório.' }, { status: 400 });
    }

    await pbRequest(`/api/collections/publisher_sources/records/${id}`, {
      method: 'DELETE',
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao remover fonte.' },
      { status: 500 },
    );
  }
}
