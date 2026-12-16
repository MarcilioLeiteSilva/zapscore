import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NewsService implements OnModuleInit {
  private readonly logger = new Logger(NewsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    // Executa reclassificação silenciosa na inicialização do servidor
    this.reclassifyNews().catch((err) => {
      this.logger.error(`Erro ao reclassificar notícias no boot: ${err.message}`);
    });
  }

  async findAll(params: { leagueId?: string; teamId?: string; limit?: string; status?: string; includeDrafts?: string }) {
    const { leagueId, teamId, limit, status, includeDrafts } = params;
    const take = limit ? parseInt(limit, 10) : 100;

    let leagueFilter: any = undefined;

    if (leagueId) {
      const extId = parseInt(leagueId, 10);
      if (!isNaN(extId) && !leagueId.includes('-')) {
        // Se for ID numérico (ex: "71", "72", "622", "135")
        leagueFilter = {
          OR: [
            {
              league: {
                externalId: extId,
              },
            },
            {
              team: {
                OR: [
                  { standings: { some: { league: { externalId: extId } } } },
                  { homeFixtures: { some: { league: { externalId: extId } } } },
                  { awayFixtures: { some: { league: { externalId: extId } } } },
                ],
              },
            },
          ],
        };
      } else {
        // Se for UUID direto
        leagueFilter = {
          OR: [
            { leagueId },
            {
              team: {
                OR: [
                  { standings: { some: { leagueId } } },
                  { homeFixtures: { some: { leagueId } } },
                  { awayFixtures: { some: { leagueId } } },
                ],
              },
            },
          ],
        };
      }
    }

    const news = await this.prisma.news.findMany({
      where: {
        ...(leagueFilter ? leagueFilter : {}),
        ...(teamId && { teamId }),
      },
      orderBy: { createdAt: 'desc' },
      take: take,
      include: {
        league: true,
        team: true,
      },
    });

    // Camada Defensiva em Tempo Real do Content Scout:
    // Protege ligas e estaduais brasileiros contra fontes estrangeiras, temas fora do futebol
    // e vazamento cruzado de blogs clubistas/regionais de outros estados.
    const resolvedExtId = leagueId && !leagueId.includes('-') ? parseInt(leagueId, 10) : (news[0]?.league?.externalId ?? null);
    const brazilianStateIds = new Set([
      629, 619, 624, 851, 475, 476, 477, 478, 853, 602, 613, 606, 614,
      609, 620, 622, 603, 608, 604, 611, 628, 630, 623, 610, 77, 616,
      621, 626, 627, 522, 520, 521, 615, 607, 631,
    ]);
    const brazilianNationalIds = new Set([71, 72, 73, 612, 74]);
    const isBrazilianStateReq = resolvedExtId !== null && brazilianStateIds.has(resolvedExtId);
    const isBrazilianLeagueReq = isBrazilianStateReq || (resolvedExtId !== null && brazilianNationalIds.has(resolvedExtId));

    if (isBrazilianLeagueReq) {
      const foreignOnlySources = [
        'football italia', 'caughtoffside', 'mundo deportivo', 'bbc sport',
        'the guardian', 'inside world football', 'sky sports', 'diario as',
        'marca', 'kicker', 'espn fc', 'cbs sports', 'talksport', 'fourfourtwo',
      ];
      const nonFootballNoise = [
        'automobilismo', 'laguna seca', 'fórmula 1', 'formula 1', 'motogp',
        'nascar', 'stock car', 'nota de us$', 'donald trump', 'eleições presidenciais',
        'roland garros', 'wimbledon', 'superliga de vôlei',
      ];
      const strictItalianTokens = [
        'football italia', 'serie a tim', 'calcio', 'scudetto', 'coppa italia',
        'serie a enilive', 'juventus', 'ac milan', 'inter milan', 'internazionale',
        'as roma', 'lazio', 'atalanta', 'fiorentina', 'bologna', 'torino', 'monza',
        'sassuolo', 'genoa', 'udinese', 'lecce', 'verona', 'cagliari', 'empoli',
        'salernitana', 'frosinone', 'como 1907', 'parma calcio', 'venezia fc',
      ];
      const brazilianClubs = [
        'flamengo', 'palmeiras', 'corinthians', 'são paulo', 'sao paulo', 'grêmio',
        'gremio', 'internacional', 'botafogo', 'fluminense', 'vasco', 'cruzeiro',
        'atlético-mg', 'atletico-mg', 'bahia', 'fortaleza', 'athletico-pr', 'cuiabá',
        'cuiaba', 'vitória', 'vitoria', 'juventude', 'criciúma', 'criciuma', 'atlético-go',
        'atletico-go', 'bragantino', 'brasileirão', 'brasileirao',
      ];
      // Fontes hiper-locais / clubistas que pertencem apenas a um estado específico
      const stateLockedSources: Array<{ token: string; allowedStates: number[] }> = [
        { token: 'central da toca', allowedStates: [629, 619] },
        { token: 'coluna do fla', allowedStates: [624, 851] },
        { token: 'nosso palestra', allowedStates: [475, 476] },
        { token: 'pb esportes', allowedStates: [603] },
        { token: 'imirante', allowedStates: [608] },
        { token: 'arena pará', allowedStates: [627] },
        { token: 'arena para', allowedStates: [627] },
        { token: 'fed amazonense', allowedStates: [522] },
      ];

      // Clubes estaduais cujos nomes são palavras comuns, estádios ou cidades de outros estados
      const homonymStateTeams = [
        'independência', 'independencia', 'independente', 'confiança', 'confianca',
        'brasília', 'brasilia', 'maracanã', 'maracana', 'horizonte', 'floresta',
        'barra', 'altos', 'decisão', 'decisao', 'river', 'palmeira', 'pantanal',
        'real', 'barcelona', 'porto', 'central', 'capital', 'trem', 'união', 'uniao',
        'nacional', 'santa catarina', 'piauí', 'piaui', 'maranhão', 'maranhao',
        'sergipe', 'amazonas', 'roraima', 'acre', 'palmas', 'globo', 'asa', 'agro', 'north',
      ];
      // Marcadores explícitos exigidos quando a notícia entra num estadual apenas por clube homônimo
      const stateContextMarkers: Record<number, string[]> = {
        520: ['acreano', 'acre', 'rio branco-ac', 'ffac', 'independência-ac', 'independencia-ac', 'galvez', 'humaitá', 'humaita', 'plácido de castro', 'adesg', 'ac24horas'],
        626: ['sergipano', 'sergipão', 'sergipao', 'sergipe', 'aracaju', 'fsf-se', 'confiança-se', 'confianca-se', 'dragão do bairro', 'itabaiana', 'lagarto fc', 'falcon fc'],
        610: ['candangão', 'candangao', 'brasiliense', 'ffdf', 'distrito federal', 'ceilândia', 'ceilandia', 'gama', 'paranoá', 'paranoa', 'real brasília', 'samambaia', 'distrito do esporte'],
        609: ['cearense', 'ceará', 'ceara', 'fortaleza', 'fcf-ce', 'maracanã-ce', 'maracana-ce', 'horizonte fc', 'floresta ec', 'iguatu', 'ferroviário-ce', 'meu vozão', 'sou fortaleza'],
        604: ['catarinense', 'santa catarina', 'florianópolis', 'balneário camboriú', 'barra fc', 'avaí', 'avai', 'figueirense', 'chapecoense', 'criciúma', 'brusque', 'joinville', 'polidoro'],
        621: ['piauiense', 'piauí', 'piaui', 'teresina', 'altos-pi', 'river-pi', 'fluminense-pi', 'parnahyba', 'oeirense', '4 de julho', 'ffp-pi'],
        622: ['pernambucano', 'pernambuco', 'recife', 'fpf-pe', 'decisão-pe', 'decisao-pe', 'sertânia', 'sport recife', 'náutico', 'nautico', 'santa cruz', 'retrô', 'retro', 'ne45', 'portal ne9'],
        623: ['sul-mato-grossense', 'sulmatogrossense', 'mato grosso do sul', 'campo grande', 'ffms', 'operário-ms', 'dourados', 'costa rica-ms', 'corumbaense', 'ivinhema', 'ge ms'],
        616: ['potiguar', 'rio grande do norte', 'natal-rn', 'mossoró', 'fnf', 'abc fc', 'américa-rn', 'america-rn', 'globo fc', 'baraúnas'],
        608: ['maranhense', 'maranhão', 'maranhao', 'são luís', 'sampaio corrêa', 'moto club', 'imperatriz', 'imirante'],
        607: ['roraimense', 'roraima', 'boa vista', 'canarinho', 'frf-rr', 'são raimundo-rr', 'baré', 'monte roraima', 'folha bv'],
        615: ['rondoniense', 'rondônia', 'rondonia', 'porto velho', 'ffer', 'ji-paraná', 'vilhena', 'genus', 'guaporé'],
        521: ['amapaense', 'amapá', 'amapa', 'macapá', 'faf-ap', 'trem desportivo', 'oratório', 'independente-ap'],
        522: ['amazonense', 'amazonas', 'manaus', 'barezão', 'faf-am', 'manauara', 'princesa do solimões', 'a crítica', 'fed amazonense'],
        631: ['tocantinense', 'tocantins', 'palmas', 'ftf', 'tocantinópolis', 'araguaína', 'gurupi'],
        630: ['mato-grossense', 'matogrossense', 'mato grosso', 'cuiabá', 'cuiaba', 'luverdense', 'mixto', 'operário vg', 'união rondonópolis'],
        77: ['alagoano', 'alagoas', 'maceió', 'arapiraca', 'crb', 'csa', 'asa de arapiraca', 'murici', 'coruripe', 'penedense', 'cruzeiro-al', 'cruzeiro de arapiraca', 'sporting fc', 'teotônio vilela', 'faf'],
        611: ['capixaba', 'espírito santo', 'vitória-es', 'desportiva ferroviária', 'rio branco-es', 'real noroeste', 'porto vitória', 'futebol capixaba', 'fes'],
      };

      const filtered = news.filter((item) => {
        const text = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        const source = (item.source || '').toLowerCase();
        const itemLeagueExtId = item.league?.externalId ?? null;
        const teamNameNorm = (item.team?.name || '').toLowerCase().trim();

        // 1. Bloqueia fontes estrangeiras em ligas/estaduais brasileiros
        if (foreignOnlySources.some((fs) => source.includes(fs))) {
          return false;
        }
        // 2. Bloqueia ruído fora do futebol (política, automobilismo, etc.)
        if (nonFootballNoise.some((kw) => text.includes(kw) || source.includes(kw))) {
          return false;
        }
        // 3. Bloqueia vazamento de blogs clubistas/locais de um estado em outro estadual
        if (isBrazilianStateReq && resolvedExtId !== null) {
          for (const rule of stateLockedSources) {
            if (source.includes(rule.token) && !rule.allowedStates.includes(resolvedExtId)) {
              return false;
            }
          }

          // 3b. Bloqueia falsos positivos por clubes homônimos / palavras comuns (ex.: Independência-AC vs Arena Independência do América-MG)
          if (itemLeagueExtId !== resolvedExtId && teamNameNorm) {
            const isHomonymTeam = homonymStateTeams.some(
              (ht) => teamNameNorm === ht || teamNameNorm.startsWith(`${ht} `) || teamNameNorm.startsWith(`${ht}-`),
            );
            if (isHomonymTeam) {
              const markers = stateContextMarkers[resolvedExtId] || [];
              const hasStateContext = markers.some((mk) => text.includes(mk) || source.includes(mk));
              if (!hasStateContext) {
                return false;
              }
            }
          }
        }
        // 4. Proteção anti-Calcio na Série A e Estaduais
        const hasItalianMarker = strictItalianTokens.some((kw) => text.includes(kw) || source.includes(kw));
        const hasBrazilianMarker = brazilianClubs.some((kw) => text.includes(kw));
        if (hasItalianMarker && !hasBrazilianMarker) {
          return false;
        }
        return true;
      });

      return this.filterByStatus(filtered, status, includeDrafts);
    }

    return this.filterByStatus(news, status, includeDrafts);
  }

  private filterByStatus(items: any[], status?: string, includeDrafts?: string) {
    const mapped = items.map((item) => {
      // Regra de status inicial: RASCUNHO por padrão.
      // Apenas itens marcados explicitamente como publicados têm status 'published'.
      const isPublished =
        item.author === 'PUBLISHED' ||
        (item.content || '').startsWith('[PUBLISHED]');
      const isDraft = !isPublished;
      return {
        ...item,
        isDraft,
        status: isDraft ? 'draft' : 'published',
      };
    });

    if (status === 'draft') {
      return mapped.filter((i) => i.isDraft);
    } else if (status === 'published') {
      return mapped.filter((i) => !i.isDraft);
    } else if (includeDrafts === 'true') {
      return mapped;
    } else {
      // Para chamadas gerais de apps, entrega apenas publicadas
      return mapped.filter((i) => !i.isDraft);
    }
  }

  async findOne(id: string) {
    return this.prisma.news.findUnique({
      where: { id },
      include: {
        league: true,
        team: true,
      },
    });
  }

  private async resolveForeignKeys(data: any) {
    const payload = { ...data };

    // Gestão de Rascunho / Publicação sem alterar schema (Status inicial = Rascunho)
    if (payload.status === 'published' || payload.isDraft === false) {
      payload.author = 'PUBLISHED';
      if (payload.content === '[DRAFT]') {
        payload.content = null;
      } else if (payload.content?.startsWith('[DRAFT] ')) {
        payload.content = payload.content.replace('[DRAFT] ', '').trim();
      }
    } else if (payload.status === 'draft' || payload.isDraft === true) {
      if (payload.author === 'PUBLISHED') {
        payload.author = null;
      }
      if (payload.content?.startsWith('[PUBLISHED] ')) {
        payload.content = payload.content.replace('[PUBLISHED] ', '').trim();
      }
    }
    delete payload.status;
    delete payload.isDraft;

    if (payload.leagueId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.leagueId);
      if (!isUuid) {
        const numId = parseInt(payload.leagueId, 10);
        const league = await this.prisma.league.findFirst({
          where: isNaN(numId) ? { id: payload.leagueId } : { OR: [{ externalId: numId }, { id: payload.leagueId }] },
        });
        payload.leagueId = league?.id || null;
      }
    }
    if (payload.teamId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.teamId);
      if (!isUuid) {
        const numId = parseInt(payload.teamId, 10);
        const team = await this.prisma.team.findFirst({
          where: isNaN(numId) ? { id: payload.teamId } : { OR: [{ externalId: numId }, { id: payload.teamId }] },
        });
        payload.teamId = team?.id || null;
      }
    }
    return payload;
  }

  async create(data: any) {
    try {
      const resolvedData = await this.resolveForeignKeys(data);
      return await this.prisma.news.create({ data: resolvedData });
    } catch (error) {
      this.logger.error('ERRO AO CRIAR NOTÍCIA NO BANCO:', error);
      throw error;
    }
  }

  async update(id: string, data: any) {
    try {
      const resolvedData = await this.resolveForeignKeys(data);
      return await this.prisma.news.update({
        where: { id },
        data: resolvedData,
      });
    } catch (error) {
      this.logger.error('ERRO AO ATUALIZAR NOTÍCIA:', error);
      throw error;
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.news.delete({
        where: { id },
      });
    } catch (error) {
      this.logger.error('ERRO AO DELETAR NOTÍCIA:', error);
      throw error;
    }
  }

  async bulkDelete(ids: string[]) {
    try {
      if (!ids || ids.length === 0) return { count: 0 };
      const res = await this.prisma.news.deleteMany({
        where: { id: { in: ids } },
      });
      return { success: true, count: res.count };
    } catch (error) {
      this.logger.error('ERRO AO DELETAR NOTÍCIAS EM LOTE:', error);
      throw error;
    }
  }

  async reclassifyNews() {
    try {
      const [serieABrasil, serieBBrasil, serieAItalia, allLeagues, allTeams] = await Promise.all([
        this.prisma.league.findUnique({ where: { externalId: 71 } }),
        this.prisma.league.findUnique({ where: { externalId: 72 } }),
        this.prisma.league.findUnique({ where: { externalId: 135 } }),
        this.prisma.league.findMany({ select: { id: true, name: true, externalId: true } }),
        this.prisma.team.findMany({ select: { id: true, name: true } }),
      ]);

      if (!serieABrasil || !serieAItalia) {
        return { message: 'Ligas não encontradas para reclassificação' };
      }

      const leaguesByExtId = new Map<number, any>();
      for (const l of allLeagues) {
        if (l.externalId) leaguesByExtId.set(l.externalId, l);
      }

      // Mapeamento direto de URLs ge.globo.com/<uf>/ para o Estadual correspondente (100% preciso para os 27 estados)
      const geStateUrlMap: Array<{ path: string; extId: number }> = [
        { path: 'ge.globo.com/ac/', extId: 520 },
        { path: 'ge.globo.com/al/', extId: 77 },
        { path: 'ge.globo.com/ap/', extId: 521 },
        { path: 'ge.globo.com/am/', extId: 522 },
        { path: 'ge.globo.com/ba/', extId: 602 },
        { path: 'ge.globo.com/ce/', extId: 609 },
        { path: 'ge.globo.com/df/', extId: 610 },
        { path: 'ge.globo.com/es/', extId: 611 },
        { path: 'ge.globo.com/go/', extId: 628 },
        { path: 'ge.globo.com/ma/', extId: 608 },
        { path: 'ge.globo.com/mt/', extId: 630 },
        { path: 'ge.globo.com/ms/', extId: 623 },
        { path: 'ge.globo.com/mg/', extId: 629 },
        { path: 'ge.globo.com/pa/', extId: 627 },
        { path: 'ge.globo.com/pb/', extId: 603 },
        { path: 'ge.globo.com/pr/', extId: 606 },
        { path: 'ge.globo.com/pe/', extId: 622 },
        { path: 'ge.globo.com/pi/', extId: 621 },
        { path: 'ge.globo.com/rj/', extId: 624 },
        { path: 'ge.globo.com/rn/', extId: 616 },
        { path: 'ge.globo.com/rs/', extId: 477 },
        { path: 'ge.globo.com/ro/', extId: 615 },
        { path: 'ge.globo.com/rr/', extId: 607 },
        { path: 'ge.globo.com/sc/', extId: 604 },
        { path: 'ge.globo.com/sp/', extId: 475 },
        { path: 'ge.globo.com/se/', extId: 626 },
        { path: 'ge.globo.com/to/', extId: 631 },
      ];

      const foreignOnlySources = [
        'football italia', 'caughtoffside', 'mundo deportivo', 'bbc sport',
        'the guardian', 'inside world football', 'sky sports', 'diario as',
        'marca', 'kicker', 'espn fc', 'cbs sports', 'talksport',
      ];

      const regionalLeagueRules: Array<{ extId: number; keywords: string[] }> = [
        { extId: 622, keywords: ['campeonato pernambucano', 'pernambucano', 'turno forró', 'turno forro', 'turno frevo', 'fpf-pe', 'futebol pernambucano', 'sport recife', 'náutico-pe', 'nautico-pe', 'santa cruz-pe', 'retrô fc', 'retro fc', 'central de caruaru', 'maguary', 'decisão-pe', 'afogados'] },
        { extId: 624, keywords: ['campeonato carioca', 'cariocão', 'cariocao', 'taça guanabara', 'taca guanabara', 'taça rio', 'taca rio', 'ferj', 'futebol carioca', 'volta redonda', 'bangu', 'boavista-rj', 'madureira', 'nova iguaçu', 'nova iguacu', 'portuguesa-rj', 'sampaio corrêa-rj', 'maricá fc', 'marica fc'] },
        { extId: 475, keywords: ['campeonato paulista', 'paulistão', 'paulistao', 'paulistão sil', 'paulistao sil', 'futebol paulista', 'fpf-sp', 'novorizontino', 'capivariano', 'botafogo-sp', 'são bernardo', 'sao bernardo', 'noroeste', 'juventus-sp', 'juventus da mooca', 'ferroviária', 'ferroviaria', 'primavera-sp', 'primavera de indaiatuba', 'portuguesa-sp', 'guarani de campinas', 'mirassol', 'ponte preta', 'inter de limeira', 'água santa', 'agua santa', 'velo clube'] },
        { extId: 629, keywords: ['campeonato mineiro', 'mineiro sicoob', 'troféu inconfidência', 'trofeu inconfidencia', 'mineirão', 'mineirao', 'fmf-mg', 'federação mineira', 'federacao mineira', 'futebol mineiro', 'atlético-mg', 'atletico-mg', 'atlético mineiro', 'atletico mineiro', 'américa-mg', 'america-mg', 'américa mineiro', 'america mineiro', 'tombense', 'athletic club', 'athletic-mg', 'pouso alegre', 'betim futebol', 'democrata gv', 'uberlândia ec', 'uberlandia ec', 'villa nova-mg', 'itabirito', 'north esporte', 'urt patos'] },
        { extId: 477, keywords: ['campeonato gaúcho', 'campeonato gaucho', 'gauchão', 'gauchao', 'futebol gaúcho', 'futebol gaucho', 'fgf-rs', 'federação gaúcha', 'federacao gaucha', 'taça farroupilha', 'taca farroupilha', 'gre-nal', 'grenal', 'grêmio', 'gremio', 'internacional', 'juventude', 'caxias', 'brasil de pelotas', 'brasil-pel', 'ypiranga-rs', 'ypiranga de erechim', 'são josé-rs', 'sao jose-rs', 'novo hamburgo', 'são luiz', 'sao luiz', 'guarany de bagé', 'guarany de bage', 'passo fundo', 'monsoon'] },
        { extId: 609, keywords: ['campeonato cearense', 'cearense', 'manjadinho', 'fcf-ce', 'federação cearense', 'federacao cearense', 'futebol cearense', 'ceará sc', 'ceara sc', 'fortaleza ec', 'ferroviário-ce', 'ferroviario-ce', 'floresta ec', 'maracanã-ce', 'maracana-ce', 'iguatu', 'horizonte fc', 'barbalha', 'tirol-ce'] },
        { extId: 602, keywords: ['campeonato baiano', 'baianão', 'baianao', 'fbf', 'futebol baiano', 'ec bahia', 'ec vitória', 'ec vitoria', 'juazeirense', 'jacuipense', 'atlético de alagoinhas', 'atletico de alagoinhas', 'jequié', 'jequie', 'barcelona de ilhéus', 'barcelona de ilheus', 'porto-ba', 'colo-colo-ba'] },
        { extId: 604, keywords: ['campeonato catarinense', 'catarinense', 'fcf-sc', 'federação catarinense', 'federacao catarinense', 'futebol catarinense', 'avaí', 'avai', 'figueirense', 'chapecoense', 'criciúma', 'criciuma', 'brusque fc', 'joinville', 'barra fc', 'marcílio dias', 'marcilio dias', 'concórdia', 'concordia', 'hercílio luz', 'hercilio luz', 'santa catarina clube'] },
        { extId: 603, keywords: ['campeonato paraibano', 'paraibano', 'fpf-pb', 'federação paraibana', 'federacao paraibana', 'futebol paraibano', 'botafogo-pb', 'campinense', 'treze fc', 'sousa ec', 'serra branca', 'nacional de patos', 'esporte de patos', 'atlético-pb', 'atletico-pb', 'atlético cajazeirense', 'atletico cajazeirense', 'cruzeiro-pb', 'cruzeiro de itaporanga', 'atlético santa rita', 'atletico santa rita', 'santa rita-pb', 'almeidão', 'amigão'] },
        { extId: 77, keywords: ['campeonato alagoano', 'alagoano', 'faf-al', 'federação alagoana', 'federacao alagoana', 'futebol alagoano', 'crb', 'csa', 'asa de arapiraca', 'murici sc', 'murici fc', 'aa coruripe', 'coruripe', 'penedense', 'cruzeiro-al', 'cruzeiro de arapiraca', 'sporting fc', 'sporting de teotônio', 'teotônio vilela', 'estádio rei pelé'] },
        { extId: 616, keywords: ['campeonato potiguar', 'potiguar', 'fnf', 'federação norte-rio-grandense', 'futebol potiguar', 'abc fc', 'américa-rn', 'america-rn', 'potiguar de mossoró', 'santa cruz de natal', 'globo fc', 'baraúnas', 'baraunas', 'força e luz', 'laguna-rn'] },
        { extId: 630, keywords: ['campeonato mato-grossense', 'campeonato matogrossense', 'matogrossense', 'mato-grossense', 'fmf-mt', 'federação mato-grossense', 'futebol mato-grossense', 'cuiabá ec', 'cuiaba ec', 'luverdense', 'mixto ec', 'operário vg', 'operario vg', 'união rondonópolis', 'uniao rondonopolis', 'primavera-mt', 'nova mutum', 'sport sinop'] },
        { extId: 623, keywords: ['campeonato sul-mato-grossense', 'sul-mato-grossense', 'sulmatogrossense', 'ffms', 'futebol sul-mato-grossense', 'operário-ms', 'operario-ms', 'dourados ac', 'costa rica-ms', 'corumbaense', 'aquidauanense', 'ivinhema', 'águia negra', 'aguia negra', 'naviraiense'] },
        { extId: 520, keywords: ['campeonato acreano', 'acreano', 'ffac', 'futebol acreano', 'rio branco-ac', 'independência-ac', 'independencia-ac', 'humaitá-ac', 'humaita-ac', 'galvez ec', 'plácido de castro', 'são francisco-ac', 'vasco-ac', 'adesg'] },
        { extId: 631, keywords: ['campeonato tocantinense', 'tocantinense', 'ftf', 'futebol tocantinense', 'tocantinópolis', 'tocantinopolis', 'araguaína', 'araguaina', 'capital fc-to', 'união araguainense', 'gurupi ec', 'bela vista-to', 'batalhão fc', 'palmas fr'] },
        { extId: 522, keywords: ['campeonato amazonense', 'amazonense', 'barezão', 'barezao', 'faf-am', 'federação amazonense', 'futebol amazonense', 'amazonas fc', 'manaus fc', 'manauara ec', 'princesa do solimões', 'nacional-am', 'parintins fc', 'são raimundo-am', 'rpe parintins'] },
        { extId: 521, keywords: ['campeonato amapaense', 'amapaense', 'amapazão', 'amapazao', 'faf-ap', 'federação amapaense', 'futebol amapaense', 'trem desportivo', 'independente-ap', 'oratório rc', 'ypiranga-ap', 'santos-ap', 'macapá ec'] },
        { extId: 610, keywords: ['campeonato brasiliense', 'brasiliense', 'candangão', 'candangao', 'ffdf', 'futebol brasiliense', 'candango', 'brasiliense fc', 'gama', 'ceilândia', 'ceilandia', 'capital cf', 'paranoá', 'paranoa', 'real brasília', 'real brasilia', 'sobradinho', 'samambaia fc'] },
        { extId: 611, keywords: ['campeonato capixaba', 'capixabão', 'capixabao', 'futebol capixaba', 'fes-es', 'federação de futebol do espírito santo', 'rio branco-es', 'desportiva ferroviária', 'vitória-es', 'real noroeste', 'porto vitória', 'nova venécia', 'jaguaré-es', 'vilavelhense'] },
        { extId: 615, keywords: ['campeonato rondoniense', 'rondoniense', 'ffer', 'futebol rondoniense', 'rondoniense sicoob', 'rondoniense sicredi', 'porto velho ec', 'ji-paraná', 'ji-parana', 'barcelona-ro', 'vilhena ec', 'genus-ro', 'guaporé-ro', 'guapore-ro', 'rolim de moura'] },
        { extId: 628, keywords: ['campeonato goiano', 'goianão', 'goianao', 'fgf-go', 'federação goiana', 'federacao goiana', 'futebol goiano', 'goiano 1ª divisão', 'goiano 1a divisao', 'vila nova', 'atlético-go', 'atletico-go', 'goiás ec', 'goias ec', 'aparecidense', 'anápolis', 'anapolis', 'crac', 'goianésia', 'goianesia', 'goiatuba', 'jataiense', 'anapolina', 'rio verde', 'abecat'] },
        { extId: 621, keywords: ['campeonato piauiense', 'piauiense', 'ffp-pi', 'federação de futebol do piauí', 'futebol piauiense', 'altos-pi', 'fluminense-pi', 'river-pi', 'rível-pi', 'parnahyba', 'oeirense', '4 de julho', 'piauí ec', 'atlético piauiense'] },
        { extId: 606, keywords: ['campeonato paranaense', 'paranaense', 'futebol paranaense', 'fpf-pr', 'athletico-pr', 'coritiba', 'operário-pr', 'operario-pr', 'maringá', 'maringa', 'londrina', 'fc cascavel', 'cianorte', 'azuriz', 'são joseense', 'sao joseense', 'paraná clube', 'parana clube', 'foz do iguaçu', 'foz do iguacu', 'paranavaí', 'paranavai', 'andrews-pr'] },
        { extId: 627, keywords: ['campeonato paraense', 'parazão', 'parazao', 'paraense a1', 'futebol paraense', 'fpf-pa', 're-pa', 'paysandu', 'clube do remo', 'tuna luso', 'castanhal', 'águia de marabá', 'aguia de maraba', 'cametá', 'cameta', 'santa rosa-pa', 'capitão poço', 'capitao poco', 'são raimundo-pa', 'sao raimundo-pa', 'amazônia independente', 'amazonia independente', 'izabelense', 'urumajó', 'urumajo'] },
        { extId: 608, keywords: ['campeonato maranhense', 'maranhense', 'fmf-ma', 'federação maranhense', 'federacao maranhense', 'futebol maranhense', 'iape', 'sampaio corrêa', 'sampaio correa', 'maranhão atlético', 'maranhao atletico', 'moto club', 'imperatriz', 'tuntum', 'pinheiro-ma', 'viana-ma', 'luminense'] },
        { extId: 626, keywords: ['campeonato sergipano', 'sergipão', 'sergipao', 'futebol sergipano', 'fsf-se', 'federação sergipana', 'confiança', 'confianca', 'club sportivo sergipe', 'cs sergipe', 'gipão', 'gipao', 'itabaiana', 'lagarto fc', 'falcon fc', 'américa de propriá', 'america de propria', 'américa-se', 'america-se', 'atlético gloriense', 'atletico gloriense', 'gloriense', 'maruinense', 'frei paulistano', 'freipaulistano', 'guarany-se', 'guarany de porto da folha'] },
        { extId: 607, keywords: ['campeonato roraimense', 'roraimense', 'roraimão', 'roraimao', 'futebol roraimense', 'frf-rr', 'federação roraimense', 'estádio canarinho', 'estadio canarinho', 'são raimundo-rr', 'sao raimundo-rr', 'mundão', 'baré', 'bare-rr', 'atlético roraima', 'atletico roraima', 'monte roraima', 'náutico-rr', 'nautico-rr', 'grêmio atlético sampaio', 'gremio atletico sampaio', 'gas-rr', 'associação esportiva real', 'real-rr'] },
        { extId: 612, keywords: ['copa do nordeste', 'nordestão', 'nordestao', 'lampions'] },
        { extId: 73, keywords: ['copa do brasil'] },
      ];

      // Ordena times por tamanho de nome decrescente para precisão
      const sortedTeams = [...allTeams].sort((a, b) => b.name.length - a.name.length);

      const italianKeywords = [
        'football italia', 'serie a tim', 'calcio', 'scudetto', 'coppa italia',
        'juventus', 'ac milan', 'inter milan', 'internazionale', 'as roma', 'lazio',
        'atalanta', 'fiorentina', 'bologna', 'torino', 'monza', 'sassuolo', 'genoa',
        'udinese', 'lecce', 'verona', 'cagliari', 'empoli', 'salernitana', 'frosinone',
        'como 1907', 'parma calcio', 'venezia fc', 'orsolini', 'berardi',
        'allegri', 'pioli', 'inzaghi', 'motta', 'gasperini', 'serie a enilive'
      ];

      const brazilSerieBKeywords = [
        'série b', 'serie b', 'chapecoense', 'sport recife', 'coritiba', 'goiás',
        'ceará', 'américa-mg', 'avaí', 'novorizontino', 'mirassol', 'vila nova',
        'operário', 'crb', 'ponte preta', 'brusque', 'paysandu', 'guarani',
        'amazonas', 'ituano', 'botafogo-sp'
      ];

      const brazilKeywords = [
        'brasileirão', 'brasileirao', 'campeonato brasileiro', 'futebol brasileiro',
        'flamengo', 'palmeiras', 'corinthians', 'são paulo', 'santos', 'grêmio', 'gremio',
        'internacional', 'botafogo', 'fluminense', 'vasco', 'cruzeiro', 'atlético-mg', 'atletico-mg',
        'bahia', 'fortaleza', 'athletico-pr', 'cuiabá', 'cuiaba', 'vitória', 'vitoria',
        'juventude', 'criciúma', 'criciuma', 'atlético-go', 'atletico-go', 'red bull bragantino',
        'bragantino'
      ];

      const allNews = await this.prisma.news.findMany({
        take: 500,
        orderBy: { createdAt: 'desc' },
      });

      let updatedCount = 0;

      for (const item of allNews) {
        const fullText = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        const source = (item.source || '').toLowerCase();
        const extUrl = (item.externalUrl || '').toLowerCase();
        const isForeignSource = foreignOnlySources.some((fs) => source.includes(fs));

        let targetLeagueId: string | null = null;
        let targetTeamId: string | null = null;

        // 0. Prioridade máxima: URL regional direta do ge.globo.com/<uf>/ (exceto futebol feminino)
        if (!extUrl.includes('futebol-feminino') && !extUrl.includes('copa-do-mundo-feminina')) {
          for (const geRule of geStateUrlMap) {
            if (extUrl.includes(geRule.path)) {
              const matchedLeague = leaguesByExtId.get(geRule.extId);
              if (matchedLeague) {
                targetLeagueId = matchedLeague.id;
                break;
              }
            }
          }
        }

        // 1. Prioridade regional: se mencionar explicitamente torneio estadual/regional (nunca para fontes estrangeiras)
        if (!targetLeagueId && !isForeignSource) {
          for (const rule of regionalLeagueRules) {
            if (rule.keywords.some((kw) => fullText.includes(kw))) {
              const matchedLeague = leaguesByExtId.get(rule.extId);
              if (matchedLeague) {
                targetLeagueId = matchedLeague.id;
                break;
              }
            }
          }
        }

        // 2. Se não for regional específico, aplica a separação de Séries A/B e Itália
        if (!targetLeagueId) {
          const isBrazilianContext = !isForeignSource && brazilKeywords.some((kw) => fullText.includes(kw));
          const isSerieBContext = !isForeignSource && brazilSerieBKeywords.some((kw) => fullText.includes(kw));
          const isItalianContext = italianKeywords.some((kw) => fullText.includes(kw));

          if (isBrazilianContext && !isItalianContext) {
            targetLeagueId = isSerieBContext && serieBBrasil ? serieBBrasil.id : serieABrasil.id;
          } else if (isItalianContext && !isBrazilianContext) {
            targetLeagueId = serieAItalia.id;
          } else if (isBrazilianContext && isItalianContext) {
            if (source.includes('gazeta') || source.includes('globo') || source.includes('lance') || source.includes('uol')) {
              targetLeagueId = serieABrasil.id;
            } else {
              targetLeagueId = serieAItalia.id;
            }
          }
        }

        // 3. Se a notícia não tiver time associado (e não for fonte estrangeira), associa time evitando nomes ambíguos
        const ambiguousTeamNames = new Set([
          'real', 'barcelona', 'porto', 'nacional', 'união', 'uniao', 'américa', 'america',
          'internacional', 'atlético', 'atletico', 'sport', 'palmas', 'brasil', 'bahia',
          'sergipe', 'goiás', 'goias', 'amazonas', 'roraima', 'acre', 'capital', 'vitória', 'vitoria',
          'independência', 'independencia', 'independente', 'confiança', 'confianca', 'confiança s.a.f.',
          'brasília', 'brasilia', 'maracanã', 'maracana', 'horizonte', 'floresta', 'barra', 'altos',
          'decisão', 'decisao', 'river', 'palmeira', 'pantanal', 'central', 'trem', 'santa catarina',
          'piauí', 'piaui', 'maranhão', 'maranhao', 'globo', 'asa', 'agro', 'north',
        ]);
        if (!item.teamId && !isForeignSource) {
          for (const team of sortedTeams) {
            const teamName = team.name.toLowerCase().trim();
            if (teamName.length < 4 || ambiguousTeamNames.has(teamName)) continue;
            if (teamName.length > 5) {
              if (fullText.includes(teamName)) {
                targetTeamId = team.id;
                break;
              }
            } else {
              const regex = new RegExp(`\\b${teamName}\\b`, 'i');
              if (regex.test(fullText)) {
                targetTeamId = team.id;
                break;
              }
            }
          }
        }

        const updateData: any = {};
        if (targetLeagueId && targetLeagueId !== item.leagueId) {
          updateData.leagueId = targetLeagueId;
        }
        if (targetTeamId && targetTeamId !== item.teamId) {
          updateData.teamId = targetTeamId;
        }

        if (Object.keys(updateData).length > 0) {
          await this.prisma.news.update({
            where: { id: item.id },
            data: updateData,
          });
          updatedCount++;
        }
      }

      this.logger.log(`[RECLASSIFY] Reclassificação concluída: ${updatedCount} notícias ajustadas com precisão.`);
      return { success: true, updatedCount };
    } catch (err: any) {
      this.logger.error(`[RECLASSIFY] Falha na reclassificação: ${err.message}`);
      return { success: false, error: err.message };
    }
  }
}
