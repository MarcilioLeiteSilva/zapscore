import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Paraibano2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Paraibano2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[PARAIBANO-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedParaibano2027();
    } catch (err: any) {
      this.logger.error(`[PARAIBANO-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedParaibano2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Campeonato Paraibano (603)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 603 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 603,
          name: 'Campeonato Paraibano',
          country: 'Brazil',
          logo: 'https://media.api-sports.io/football/leagues/603.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[PARAIBANO-2027-SEEDER] Liga 603 criada no banco.');
    }

    // 2. Upsert dos 10 Clubes Oficiais da Tabela Básica FPF-PB 2027 com Escudos Verificados HTTP 200 (oGol CDN)
    const TEAMS_DEF = [
      {
        key: 'botafogo_pb',
        externalId: 1197,
        name: 'Botafogo-PB',
        code: 'BOT',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3153_imgbank_1683641784.png',
      },
      {
        key: 'campinense',
        externalId: 2209,
        name: 'Campinense',
        code: 'CAM',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3171_imgbank_1685115128.png',
      },
      {
        key: 'treze',
        externalId: 7787,
        name: 'Treze',
        code: 'TRE',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3499_imgbank_1719413378.png',
      },
      {
        key: 'sousa',
        externalId: 7864,
        name: 'Sousa',
        code: 'SOU',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/13250_imgbank_1683641394.png',
      },
      {
        key: 'serra_branca',
        externalId: 20710,
        name: 'Serra Branca',
        code: 'SBR',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/15642_imgbank_1675182804.png',
      },
      {
        key: 'nacional_patos',
        externalId: 12908,
        name: 'Nacional de Patos',
        code: 'NAC',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/9786_imgbank_1685115286.png',
      },
      {
        key: 'esporte_patos',
        externalId: 22362,
        name: 'Esporte de Patos',
        code: 'ECP',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/14/21214_logo_esporte_20260219155207.png',
      },
      {
        key: 'atletico_pb',
        externalId: 10670,
        name: 'Atlético-PB',
        code: 'ATL',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3130_imgbank.png',
      },
      {
        key: 'cruzeiro_pb',
        externalId: 202760391,
        name: 'Cruzeiro-PB',
        code: 'CRU',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/15640_imgbank_1736179550.png',
      },
      {
        key: 'santa_rita',
        externalId: 202760392,
        name: 'Santa Rita',
        code: 'SRI',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/49/386949_logo_santa_rita_pb.jpg',
      },
    ];

    const teamDbMap = new Map<string, string>(); // key -> team.id (UUID)

    for (const t of TEAMS_DEF) {
      const team = await this.prisma.team.upsert({
        where: { externalId: t.externalId },
        update: { name: t.name, code: t.code, logo: t.logo },
        create: {
          externalId: t.externalId,
          name: t.name,
          code: t.code,
          logo: t.logo,
          country: 'Brazil',
        },
      });
      teamDbMap.set(t.key, team.id);
    }

    // 3. Upsert da Classificação Inicial (10 clubes zerados — Grupo Único)
    let rank = 1;
    for (const t of TEAMS_DEF) {
      const teamId = teamDbMap.get(t.key)!;
      await this.prisma.standing.upsert({
        where: {
          leagueId_teamId_season: {
            leagueId: league.id,
            teamId: teamId,
            season: 2027,
          },
        },
        update: {},
        create: {
          leagueId: league.id,
          teamId: teamId,
          season: 2027,
          rank: rank++,
          points: 0,
          played: 0,
          win: 0,
          draw: 0,
          lose: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          goalsDiff: 0,
        },
      });
    }

    // 4. Verificar se as 45 partidas oficiais da 1ª Fase já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 45) {
      const msg = `Paraibano 2027 já possui ${existingCount} partidas cadastradas. Escudos e classificação sincronizados.`;
      this.logger.log(`[PARAIBANO-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[PARAIBANO-2027-SEEDER] Populando 10 clubes oficiais e 45 jogos da Tabela Básica FPF-PB 2027...');

    // 5. As 45 Partidas Oficiais da 1ª Fase (9 Rodadas, Turno Único — FPF-PB 2027)
    // PROIBIDO inserir jogos de Semifinais/Final com clubes fictícios antes da definição em campo.
    const VENUE_BY_HOME: Record<string, { estadio: string; cidade: string }> = {
      botafogo_pb: { estadio: 'Estádio Almeidão', cidade: 'João Pessoa' },
      campinense: { estadio: 'Estádio Amigão', cidade: 'Campina Grande' },
      treze: { estadio: 'Estádio Amigão', cidade: 'Campina Grande' },
      sousa: { estadio: 'Estádio Marizão', cidade: 'Sousa' },
      serra_branca: { estadio: 'Estádio Amigão', cidade: 'Campina Grande' },
      nacional_patos: { estadio: 'Estádio José Cavalcanti', cidade: 'Patos' },
      esporte_patos: { estadio: 'Estádio José Cavalcanti', cidade: 'Patos' },
      atletico_pb: { estadio: 'Estádio Perpetão', cidade: 'Cajazeiras' },
      cruzeiro_pb: { estadio: 'Estádio Zezão', cidade: 'Itaporanga' },
      santa_rita: { estadio: 'Estádio Teixeirão', cidade: 'Santa Rita' },
    };

    const MATCHES_SCHEDULE = [
      // 1ª Rodada (abertura em 16/01/2027)
      { ref: 1, rod: '1ª Rodada', data: '2027-01-16T19:00:00Z', home: 'botafogo_pb', away: 'nacional_patos' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-16T19:00:00Z', home: 'campinense', away: 'esporte_patos' },
      { ref: 3, rod: '1ª Rodada', data: '2027-01-16T19:00:00Z', home: 'cruzeiro_pb', away: 'treze' },
      { ref: 4, rod: '1ª Rodada', data: '2027-01-17T19:00:00Z', home: 'sousa', away: 'serra_branca' },
      { ref: 5, rod: '1ª Rodada', data: '2027-01-17T19:00:00Z', home: 'santa_rita', away: 'atletico_pb' },

      // 2ª Rodada (20/01/2027)
      { ref: 6, rod: '2ª Rodada', data: '2027-01-20T23:00:00Z', home: 'serra_branca', away: 'botafogo_pb' },
      { ref: 7, rod: '2ª Rodada', data: '2027-01-20T23:00:00Z', home: 'nacional_patos', away: 'campinense' },
      { ref: 8, rod: '2ª Rodada', data: '2027-01-20T23:00:00Z', home: 'treze', away: 'sousa' },
      { ref: 9, rod: '2ª Rodada', data: '2027-01-21T23:00:00Z', home: 'atletico_pb', away: 'cruzeiro_pb' },
      { ref: 10, rod: '2ª Rodada', data: '2027-01-21T23:00:00Z', home: 'esporte_patos', away: 'santa_rita' },

      // 3ª Rodada (24/01/2027)
      { ref: 11, rod: '3ª Rodada', data: '2027-01-24T19:00:00Z', home: 'treze', away: 'botafogo_pb' },
      { ref: 12, rod: '3ª Rodada', data: '2027-01-24T19:00:00Z', home: 'campinense', away: 'atletico_pb' },
      { ref: 13, rod: '3ª Rodada', data: '2027-01-24T19:00:00Z', home: 'sousa', away: 'santa_rita' },
      { ref: 14, rod: '3ª Rodada', data: '2027-01-24T19:00:00Z', home: 'nacional_patos', away: 'esporte_patos' },
      { ref: 15, rod: '3ª Rodada', data: '2027-01-24T19:00:00Z', home: 'cruzeiro_pb', away: 'serra_branca' },

      // 4ª Rodada (27/01/2027)
      { ref: 16, rod: '4ª Rodada', data: '2027-01-27T23:00:00Z', home: 'botafogo_pb', away: 'cruzeiro_pb' },
      { ref: 17, rod: '4ª Rodada', data: '2027-01-27T23:00:00Z', home: 'serra_branca', away: 'campinense' },
      { ref: 18, rod: '4ª Rodada', data: '2027-01-27T23:00:00Z', home: 'atletico_pb', away: 'treze' },
      { ref: 19, rod: '4ª Rodada', data: '2027-01-28T23:00:00Z', home: 'santa_rita', away: 'nacional_patos' },
      { ref: 20, rod: '4ª Rodada', data: '2027-01-28T23:00:00Z', home: 'esporte_patos', away: 'sousa' },

      // 5ª Rodada (31/01/2027)
      { ref: 21, rod: '5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'campinense', away: 'cruzeiro_pb' },
      { ref: 22, rod: '5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'nacional_patos', away: 'atletico_pb' },
      { ref: 23, rod: '5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'treze', away: 'esporte_patos' },
      { ref: 24, rod: '5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'sousa', away: 'botafogo_pb' },
      { ref: 25, rod: '5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'serra_branca', away: 'santa_rita' },

      // 6ª Rodada — Clássico dos Maiorais (Campinense x Treze) (07/02/2027)
      { ref: 26, rod: '6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'campinense', away: 'treze' },
      { ref: 27, rod: '6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'botafogo_pb', away: 'santa_rita' },
      { ref: 28, rod: '6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'nacional_patos', away: 'serra_branca' },
      { ref: 29, rod: '6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'atletico_pb', away: 'esporte_patos' },
      { ref: 30, rod: '6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'cruzeiro_pb', away: 'sousa' },

      // 7ª Rodada — Clássico Emoção (Botafogo-PB x Campinense) (14/02/2027)
      { ref: 31, rod: '7ª Rodada', data: '2027-02-14T19:00:00Z', home: 'botafogo_pb', away: 'campinense' },
      { ref: 32, rod: '7ª Rodada', data: '2027-02-14T19:00:00Z', home: 'esporte_patos', away: 'cruzeiro_pb' },
      { ref: 33, rod: '7ª Rodada', data: '2027-02-14T19:00:00Z', home: 'serra_branca', away: 'atletico_pb' },
      { ref: 34, rod: '7ª Rodada', data: '2027-02-14T19:00:00Z', home: 'sousa', away: 'nacional_patos' },
      { ref: 35, rod: '7ª Rodada', data: '2027-02-14T19:00:00Z', home: 'santa_rita', away: 'treze' },

      // 8ª Rodada (21/02/2027)
      { ref: 36, rod: '8ª Rodada', data: '2027-02-21T19:00:00Z', home: 'treze', away: 'serra_branca' },
      { ref: 37, rod: '8ª Rodada', data: '2027-02-21T19:00:00Z', home: 'esporte_patos', away: 'botafogo_pb' },
      { ref: 38, rod: '8ª Rodada', data: '2027-02-21T19:00:00Z', home: 'cruzeiro_pb', away: 'nacional_patos' },
      { ref: 39, rod: '8ª Rodada', data: '2027-02-21T19:00:00Z', home: 'atletico_pb', away: 'sousa' },
      { ref: 40, rod: '8ª Rodada', data: '2027-02-21T19:00:00Z', home: 'campinense', away: 'santa_rita' },

      // 9ª Rodada — Encerramento da 1ª Fase (28/02/2027)
      { ref: 41, rod: '9ª Rodada', data: '2027-02-28T19:00:00Z', home: 'botafogo_pb', away: 'atletico_pb' },
      { ref: 42, rod: '9ª Rodada', data: '2027-02-28T19:00:00Z', home: 'nacional_patos', away: 'treze' },
      { ref: 43, rod: '9ª Rodada', data: '2027-02-28T19:00:00Z', home: 'sousa', away: 'campinense' },
      { ref: 44, rod: '9ª Rodada', data: '2027-02-28T19:00:00Z', home: 'santa_rita', away: 'cruzeiro_pb' },
      { ref: 45, rod: '9ª Rodada', data: '2027-02-28T19:00:00Z', home: 'serra_branca', away: 'esporte_patos' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202760300 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);
      const venue = VENUE_BY_HOME[m.home] || { estadio: 'A definir', cidade: 'Paraíba' };

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[PARAIBANO-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: new Date(m.data),
          round: m.rod,
          venueName: venue.estadio,
          venueCity: venue.cidade,
          statusLong: 'Not Started',
          statusShort: 'NS',
        },
        create: {
          externalId: extId,
          leagueId: league.id,
          season: 2027,
          date: new Date(m.data),
          round: m.rod,
          statusLong: 'Not Started',
          statusShort: 'NS',
          venueName: venue.estadio,
          venueCity: venue.cidade,
          homeTeamId,
          awayTeamId,
        },
      });

      insertedFixtures++;
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 10 clubes registrados para o Paraibano 2027.`;
    this.logger.log(`[PARAIBANO-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
