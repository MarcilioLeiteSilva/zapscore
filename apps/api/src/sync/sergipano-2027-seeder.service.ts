import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Sergipano2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Sergipano2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[SERGIPANO-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedSergipano2027();
    } catch (err: any) {
      this.logger.error(`[SERGIPANO-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedSergipano2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Campeonato Sergipano Série A1 (626)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 626 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 626,
          name: 'Campeonato Sergipano',
          country: 'Brazil',
          logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/626.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[SERGIPANO-2027-SEEDER] Liga 626 criada no banco.');
    }

    // 2. Upsert dos 10 Clubes Oficiais do Sergipano Série A1 2027 (FSF)
    // Grupo A: América de Propriá, Atlético Gloriense, Confiança S.A.F., Lagarto, Maruinense
    // Grupo B: Falcon, Frei Paulistano, Guarany, Itabaiana, Sergipe
    const TEAMS_DEF = [
      // Grupo A
      { key: 'america_se', externalId: 18298, name: 'América de Propriá', code: 'AME', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/18298.png' },
      { key: 'gloriense', externalId: 15604, name: 'Atlético Gloriense', code: 'GLO', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/15604.png' },
      { key: 'confianca', externalId: 7772, name: 'Confiança S.A.F.', code: 'CON', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7772.png' },
      { key: 'lagarto', externalId: 10002, name: 'Lagarto', code: 'LAG', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10002.png' },
      { key: 'maruinense', externalId: 15605, name: 'Maruinense', code: 'MAR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/15605.png' },
      // Grupo B
      { key: 'falcon', externalId: 18299, name: 'Falcon', code: 'FAL', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/18299.png' },
      { key: 'frei_paulistano', externalId: 10001, name: 'Frei Paulistano', code: 'FRE', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10001.png' },
      { key: 'guarany', externalId: 24812, name: 'Guarany', code: 'GUA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/24812.png' },
      { key: 'itabaiana', externalId: 2204, name: 'Itabaiana', code: 'ITA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2204.png' },
      { key: 'sergipe', externalId: 2224, name: 'Sergipe', code: 'SER', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2224.png' },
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

    // 3. Upsert da Classificação Inicial (10 clubes zerados)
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

    // 4. Verificar se os 50 jogos oficiais da 1ª Fase já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 50) {
      const msg = `Sergipano 2027 clubes verificados e já possui ${existingCount} partidas cadastradas.`;
      this.logger.log(`[SERGIPANO-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[SERGIPANO-2027-SEEDER] Populando 50 partidas oficiais da Tabela Básica FSF 2027 (10 rodadas)...');

    // 5. As 50 Partidas Oficiais da 1ª Fase (Tabela Básica FSF — Revisão 01/12/2026)
    // Confrontos cruzados Grupo A x Grupo B em ida e volta (tabela espelhada).
    // Estádio e cidade mantidos como 'A definir' / 'SE' conforme tabela básica oficial da FSF.
    const MATCHES_SCHEDULE = [
      // 1ª Rodada (09/01 ou 10/01 — Sáb ou Dom)
      { ref: 1, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'sergipe', away: 'maruinense' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'guarany', away: 'gloriense' },
      { ref: 3, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'confianca', away: 'frei_paulistano' },
      { ref: 4, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'america_se', away: 'itabaiana' },
      { ref: 5, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'lagarto', away: 'falcon' },

      // 2ª Rodada (13/01 ou 14/01 — Qua ou Qui)
      { ref: 6, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'gloriense', away: 'sergipe' },
      { ref: 7, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'guarany', away: 'confianca' },
      { ref: 8, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'frei_paulistano', away: 'america_se' },
      { ref: 9, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'itabaiana', away: 'lagarto' },
      { ref: 10, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'falcon', away: 'maruinense' },

      // 3ª Rodada (16/01 ou 17/01 — Sáb ou Dom)
      { ref: 11, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'confianca', away: 'sergipe' },
      { ref: 12, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'america_se', away: 'guarany' },
      { ref: 13, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'lagarto', away: 'frei_paulistano' },
      { ref: 14, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'maruinense', away: 'itabaiana' },
      { ref: 15, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'gloriense', away: 'falcon' },

      // 4ª Rodada (20/01 ou 21/01 — Qua ou Qui)
      { ref: 16, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'sergipe', away: 'america_se' },
      { ref: 17, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'guarany', away: 'lagarto' },
      { ref: 18, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'frei_paulistano', away: 'maruinense' },
      { ref: 19, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'itabaiana', away: 'gloriense' },
      { ref: 20, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'falcon', away: 'confianca' },

      // 5ª Rodada (23/01 ou 24/01 — Sáb ou Dom)
      { ref: 21, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'lagarto', away: 'sergipe' },
      { ref: 22, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'maruinense', away: 'guarany' },
      { ref: 23, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'gloriense', away: 'frei_paulistano' },
      { ref: 24, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'confianca', away: 'itabaiana' },
      { ref: 25, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'america_se', away: 'falcon' },

      // 6ª Rodada (30/01 ou 31/01 — Sáb ou Dom)
      { ref: 26, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'sergipe', away: 'lagarto' },
      { ref: 27, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'guarany', away: 'maruinense' },
      { ref: 28, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'frei_paulistano', away: 'gloriense' },
      { ref: 29, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'itabaiana', away: 'confianca' },
      { ref: 30, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'falcon', away: 'america_se' },

      // 7ª Rodada (06/02 ou 07/02 — Sáb ou Dom)
      { ref: 31, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'america_se', away: 'sergipe' },
      { ref: 32, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'lagarto', away: 'guarany' },
      { ref: 33, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'maruinense', away: 'frei_paulistano' },
      { ref: 34, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'gloriense', away: 'itabaiana' },
      { ref: 35, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'confianca', away: 'falcon' },

      // 8ª Rodada (13/02 ou 14/02 — Sáb ou Dom)
      { ref: 36, rod: '8ª Rodada', data: '2027-02-13T19:00:00Z', home: 'sergipe', away: 'confianca' },
      { ref: 37, rod: '8ª Rodada', data: '2027-02-13T19:00:00Z', home: 'guarany', away: 'america_se' },
      { ref: 38, rod: '8ª Rodada', data: '2027-02-13T19:00:00Z', home: 'frei_paulistano', away: 'lagarto' },
      { ref: 39, rod: '8ª Rodada', data: '2027-02-13T19:00:00Z', home: 'itabaiana', away: 'maruinense' },
      { ref: 40, rod: '8ª Rodada', data: '2027-02-13T19:00:00Z', home: 'falcon', away: 'gloriense' },

      // 9ª Rodada (17/02 ou 18/02 — Qua ou Qui)
      { ref: 41, rod: '9ª Rodada', data: '2027-02-17T22:00:00Z', home: 'sergipe', away: 'gloriense' },
      { ref: 42, rod: '9ª Rodada', data: '2027-02-17T22:00:00Z', home: 'confianca', away: 'guarany' },
      { ref: 43, rod: '9ª Rodada', data: '2027-02-17T22:00:00Z', home: 'america_se', away: 'frei_paulistano' },
      { ref: 44, rod: '9ª Rodada', data: '2027-02-17T22:00:00Z', home: 'lagarto', away: 'itabaiana' },
      { ref: 45, rod: '9ª Rodada', data: '2027-02-17T22:00:00Z', home: 'maruinense', away: 'falcon' },

      // 10ª Rodada (20/02 ou 21/02 — Sáb ou Dom)
      { ref: 46, rod: '10ª Rodada', data: '2027-02-20T19:00:00Z', home: 'maruinense', away: 'sergipe' },
      { ref: 47, rod: '10ª Rodada', data: '2027-02-20T19:00:00Z', home: 'gloriense', away: 'guarany' },
      { ref: 48, rod: '10ª Rodada', data: '2027-02-20T19:00:00Z', home: 'frei_paulistano', away: 'confianca' },
      { ref: 49, rod: '10ª Rodada', data: '2027-02-20T19:00:00Z', home: 'itabaiana', away: 'america_se' },
      { ref: 50, rod: '10ª Rodada', data: '2027-02-20T19:00:00Z', home: 'falcon', away: 'lagarto' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202762600 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[SERGIPANO-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: new Date(m.data),
          round: m.rod,
          venueName: 'A definir',
          venueCity: 'SE',
          homeTeamId,
          awayTeamId,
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
          venueName: 'A definir',
          venueCity: 'SE',
          homeTeamId,
          awayTeamId,
        },
      });

      insertedFixtures++;
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 10 clubes registrados para o Sergipano 2027.`;
    this.logger.log(`[SERGIPANO-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
