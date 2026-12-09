import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Roraimense2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Roraimense2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[RORAIMENSE-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedRoraimense2027();
    } catch (err: any) {
      this.logger.error(`[RORAIMENSE-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedRoraimense2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Campeonato Roraimense (607)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 607 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 607,
          name: 'Campeonato Roraimense',
          country: 'Brazil',
          logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/607.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[RORAIMENSE-2027-SEEDER] Liga 607 criada no banco.');
    }

    // 2. Upsert dos 7 Clubes Oficiais do Roraimense 2027 (FRF — Grupo Único)
    const TEAMS_DEF = [
      { key: 'real_rr', externalId: 760, name: 'Real', code: 'REA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/760.png' },
      { key: 'atletico_roraima', externalId: 7821, name: 'Atlético Roraima', code: 'ATR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7821.png' },
      { key: 'bare', externalId: 7840, name: 'Baré', code: 'BAR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7840.png' },
      { key: 'gas', externalId: 12916, name: 'GAS', code: 'GAS', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/12916.png' },
      { key: 'monte_roraima', externalId: 23158, name: 'Monte Roraima', code: 'MRO', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/23158.png' },
      { key: 'nautico_rr', externalId: 7876, name: 'Náutico', code: 'NAU', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7876.png' },
      { key: 'sao_raimundo_rr', externalId: 1218, name: 'São Raimundo', code: 'SRA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/1218.png' },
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

    // 3. Upsert da Classificação Inicial (7 clubes zerados — Grupo Único)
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

    // 4. Verificar se os 21 jogos oficiais da 1ª Fase já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 21) {
      const msg = `Roraimense 2027 clubes verificados e já possui ${existingCount} partidas cadastradas.`;
      this.logger.log(`[RORAIMENSE-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[RORAIMENSE-2027-SEEDER] Populando 21 partidas oficiais da Tabela Básica FRF 2027 (11 rodadas)...');

    // 5. As 21 Partidas Oficiais da 1ª Fase (Tabela Básica FRF 2027 — Grupo Único, Turno Único)
    // Horários oficiais de Boa Vista/RR (UTC-4), todos previstos para o Estádio Canarinho.
    const MATCHES_SCHEDULE = [
      // 1ª Rodada — 16/01 (sábado)
      { ref: 1, rod: '1ª Rodada', data: '2027-01-16T17:00:00-04:00', home: 'bare', away: 'sao_raimundo_rr' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-16T19:00:00-04:00', home: 'gas', away: 'nautico_rr' },

      // 2ª Rodada — 19/01 (terça)
      { ref: 3, rod: '2ª Rodada', data: '2027-01-19T19:00:00-04:00', home: 'real_rr', away: 'monte_roraima' },
      { ref: 4, rod: '2ª Rodada', data: '2027-01-19T21:00:00-04:00', home: 'sao_raimundo_rr', away: 'atletico_roraima' },

      // 3ª Rodada — 23/01 (sábado)
      { ref: 5, rod: '3ª Rodada', data: '2027-01-23T17:00:00-04:00', home: 'nautico_rr', away: 'real_rr' },
      { ref: 6, rod: '3ª Rodada', data: '2027-01-23T19:00:00-04:00', home: 'gas', away: 'bare' },

      // 4ª Rodada — 26/01 (terça)
      { ref: 7, rod: '4ª Rodada', data: '2027-01-26T19:00:00-04:00', home: 'monte_roraima', away: 'sao_raimundo_rr' },
      { ref: 8, rod: '4ª Rodada', data: '2027-01-26T21:00:00-04:00', home: 'bare', away: 'atletico_roraima' },

      // 5ª Rodada — 30/01 (sábado)
      { ref: 9, rod: '5ª Rodada', data: '2027-01-30T17:00:00-04:00', home: 'atletico_roraima', away: 'monte_roraima' },
      { ref: 10, rod: '5ª Rodada', data: '2027-01-30T19:00:00-04:00', home: 'real_rr', away: 'sao_raimundo_rr' },

      // 6ª Rodada — 02/02 (terça)
      { ref: 11, rod: '6ª Rodada', data: '2027-02-02T19:00:00-04:00', home: 'monte_roraima', away: 'gas' },
      { ref: 12, rod: '6ª Rodada', data: '2027-02-02T21:00:00-04:00', home: 'real_rr', away: 'bare' },

      // 7ª Rodada — 06/02 (sábado)
      { ref: 13, rod: '7ª Rodada', data: '2027-02-06T17:00:00-04:00', home: 'sao_raimundo_rr', away: 'nautico_rr' },
      { ref: 14, rod: '7ª Rodada', data: '2027-02-06T19:00:00-04:00', home: 'atletico_roraima', away: 'gas' },

      // 8ª Rodada — 09/02 (terça)
      { ref: 15, rod: '8ª Rodada', data: '2027-02-09T19:00:00-04:00', home: 'gas', away: 'real_rr' },
      { ref: 16, rod: '8ª Rodada', data: '2027-02-09T21:00:00-04:00', home: 'monte_roraima', away: 'nautico_rr' },

      // 9ª Rodada — 13/02 (sábado)
      { ref: 17, rod: '9ª Rodada', data: '2027-02-13T17:00:00-04:00', home: 'atletico_roraima', away: 'real_rr' },
      { ref: 18, rod: '9ª Rodada', data: '2027-02-13T19:00:00-04:00', home: 'nautico_rr', away: 'bare' },

      // 10ª Rodada — 16/02 (terça)
      { ref: 19, rod: '10ª Rodada', data: '2027-02-16T19:00:00-04:00', home: 'bare', away: 'monte_roraima' },

      // 11ª Rodada — 20/02 (sábado)
      { ref: 20, rod: '11ª Rodada', data: '2027-02-20T17:00:00-04:00', home: 'nautico_rr', away: 'atletico_roraima' },
      { ref: 21, rod: '11ª Rodada', data: '2027-02-20T19:00:00-04:00', home: 'sao_raimundo_rr', away: 'gas' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202760700 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[RORAIMENSE-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: new Date(m.data),
          round: m.rod,
          venueName: 'Estádio Canarinho',
          venueCity: 'Boa Vista',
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
          venueName: 'Estádio Canarinho',
          venueCity: 'Boa Vista',
          homeTeamId,
          awayTeamId,
        },
      });

      insertedFixtures++;
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 7 clubes registrados para o Roraimense 2027.`;
    this.logger.log(`[RORAIMENSE-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
