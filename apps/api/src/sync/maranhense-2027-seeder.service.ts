import { Injectable, Logger, OnApplicationBootstrap, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class Maranhense2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Maranhense2027SeederService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async onApplicationBootstrap() {
    this.logger.log('[MARANHENSE-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedMaranhense2027();
    } catch (err: any) {
      this.logger.error(`[MARANHENSE-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedMaranhense2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    try {
      return await this._executeSeed();
    } catch (err: any) {
      this.logger.error(`[MARANHENSE-2027-SEEDER] ERRO FATAL: ${err.message}`, err.stack);
      return { success: false, fixturesCount: 0, message: `Erro: ${err.message}` };
    }
  }

  private async _executeSeed(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou atualizar a liga Campeonato Maranhense (608)
    const league = await this.prisma.league.upsert({
      where: { externalId: 608 },
      update: {
        name: 'Campeonato Maranhense 1ª Divisão',
        country: 'Brasil',
        logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/608.png',
        season: 2027,
      },
      create: {
        externalId: 608,
        name: 'Campeonato Maranhense 1ª Divisão',
        country: 'Brasil',
        logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/608.png',
        type: 'League',
        season: 2027,
      },
    });

    // 2. Os 8 clubes oficiais da FMF Série A para 2027
    const TEAMS_DEF = [
      { key: 'iape', externalId: 26707, name: 'IAPE', code: 'IAP', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/26707.png' },
      { key: 'sampaio', externalId: 155, name: 'Sampaio Corrêa', code: 'SAM', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/155.png' },
      { key: 'maranhao', externalId: 7832, name: 'Maranhão', code: 'MAC', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7832.png' },
      { key: 'moto', externalId: 2216, name: 'Moto Club', code: 'MOT', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2216.png' },
      { key: 'imperatriz', externalId: 2213, name: 'Imperatriz', code: 'IMP', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2213.png' },
      { key: 'lagoverde', externalId: 280608, name: 'Lago Verde', code: 'LVE', logo: 'https://wsrv.nl/?url=thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/LagoVerdeECLogo.png/500px-LagoVerdeECLogo.png' },
      { key: 'luminense', externalId: 280609, name: 'Luminense', code: 'LUM', logo: 'https://wsrv.nl/?url=upload.wikimedia.org/wikipedia/pt/2/28/Luminense_AC.png' },
      { key: 'araioses', externalId: 280610, name: 'Olímpia / Araioses', code: 'ARA', logo: 'https://wsrv.nl/?url=upload.wikimedia.org/wikipedia/pt/8/8a/AraiosesFC.png' },
    ];

    const teamDbMap = new Map<string, string>();

    for (const t of TEAMS_DEF) {
      const team = await this.prisma.team.upsert({
        where: { externalId: t.externalId },
        update: {
          name: t.name,
          logo: t.logo,
          code: t.code,
        },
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

    // 3. Upsert da Classificação Inicial (8 clubes zerados)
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

    // 4. As 28 Partidas Oficiais da Tabela Básica da FMF 2027
    const MATCHES_SCHEDULE = [
      // 1ª Rodada
      { ref: 1, rod: '1ª Rodada', data: '2027-01-09T16:00:00Z', home: 'iape', away: 'sampaio', estadio: 'Estádio Castelão', cidade: 'São Luís' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-09T19:30:00Z', home: 'imperatriz', away: 'lagoverde', estadio: 'Estádio Frei Epifânio', cidade: 'Imperatriz' },
      { ref: 3, rod: '1ª Rodada', data: '2027-01-10T16:00:00Z', home: 'maranhao', away: 'luminense', estadio: 'Estádio Castelão', cidade: 'São Luís' },
      { ref: 4, rod: '1ª Rodada', data: '2027-01-10T16:00:00Z', home: 'moto', away: 'araioses', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },

      // 2ª Rodada
      { ref: 5, rod: '2ª Rodada', data: '2027-01-16T16:00:00Z', home: 'iape', away: 'moto', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 6, rod: '2ª Rodada', data: '2027-01-16T18:00:00Z', home: 'lagoverde', away: 'maranhao', estadio: 'Estádio Coqueirão', cidade: 'Lago Verde' },
      { ref: 7, rod: '2ª Rodada', data: '2027-01-17T19:30:00Z', home: 'sampaio', away: 'araioses', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 8, rod: '2ª Rodada', data: '2027-01-17T19:30:00Z', home: 'luminense', away: 'imperatriz', estadio: 'Estádio Dário Santos', cidade: 'São José de Ribamar' },

      // 3ª Rodada
      { ref: 9, rod: '3ª Rodada', data: '2027-01-20T19:30:00Z', home: 'maranhao', away: 'imperatriz', estadio: 'Estádio Castelão', cidade: 'São Luís' },
      { ref: 10, rod: '3ª Rodada', data: '2027-01-20T19:30:00Z', home: 'sampaio', away: 'lagoverde', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 11, rod: '3ª Rodada', data: '2027-01-20T19:30:00Z', home: 'luminense', away: 'moto', estadio: 'Estádio Dário Santos', cidade: 'São José de Ribamar' },
      { ref: 12, rod: '3ª Rodada', data: '2027-01-21T19:30:00Z', home: 'araioses', away: 'iape', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },

      // 4ª Rodada
      { ref: 13, rod: '4ª Rodada', data: '2027-01-23T16:00:00Z', home: 'moto', away: 'maranhao', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 14, rod: '4ª Rodada', data: '2027-01-23T16:00:00Z', home: 'iape', away: 'luminense', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 15, rod: '4ª Rodada', data: '2027-01-23T19:30:00Z', home: 'imperatriz', away: 'sampaio', estadio: 'Estádio Frei Epifânio', cidade: 'Imperatriz' },
      { ref: 16, rod: '4ª Rodada', data: '2027-01-24T16:00:00Z', home: 'araioses', away: 'lagoverde', estadio: 'Estádio Castelão', cidade: 'São Luís' },

      // 5ª Rodada
      { ref: 17, rod: '5ª Rodada', data: '2027-01-30T16:00:00Z', home: 'luminense', away: 'araioses', estadio: 'Estádio Dário Santos', cidade: 'São José de Ribamar' },
      { ref: 18, rod: '5ª Rodada', data: '2027-01-30T19:30:00Z', home: 'imperatriz', away: 'moto', estadio: 'Estádio Frei Epifânio', cidade: 'Imperatriz' },
      { ref: 19, rod: '5ª Rodada', data: '2027-01-31T16:00:00Z', home: 'maranhao', away: 'sampaio', estadio: 'Estádio Castelão', cidade: 'São Luís' },
      { ref: 20, rod: '5ª Rodada', data: '2027-01-31T18:00:00Z', home: 'lagoverde', away: 'iape', estadio: 'Estádio Coqueirão', cidade: 'Lago Verde' },

      // 6ª Rodada
      { ref: 21, rod: '6ª Rodada', data: '2027-02-10T19:30:00Z', home: 'iape', away: 'imperatriz', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 22, rod: '6ª Rodada', data: '2027-02-10T19:30:00Z', home: 'sampaio', away: 'luminense', estadio: 'Estádio Castelão', cidade: 'São Luís' },
      { ref: 23, rod: '6ª Rodada', data: '2027-02-11T19:30:00Z', home: 'moto', away: 'lagoverde', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 24, rod: '6ª Rodada', data: '2027-02-11T19:30:00Z', home: 'araioses', away: 'maranhao', estadio: 'Estádio Castelão', cidade: 'São Luís' },

      // 7ª Rodada
      { ref: 25, rod: '7ª Rodada', data: '2027-02-14T16:00:00Z', home: 'maranhao', away: 'iape', estadio: 'Estádio Nhozinho Santos', cidade: 'São Luís' },
      { ref: 26, rod: '7ª Rodada', data: '2027-02-14T16:00:00Z', home: 'sampaio', away: 'moto', estadio: 'Estádio Castelão', cidade: 'São Luís' },
      { ref: 27, rod: '7ª Rodada', data: '2027-02-14T16:00:00Z', home: 'lagoverde', away: 'luminense', estadio: 'Estádio Coqueirão', cidade: 'Lago Verde' },
      { ref: 28, rod: '7ª Rodada', data: '2027-02-14T16:00:00Z', home: 'imperatriz', away: 'araioses', estadio: 'Estádio Frei Epifânio', cidade: 'Imperatriz' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202760800 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[MARANHENSE-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: new Date(m.data),
          round: m.rod,
          venueName: m.estadio,
          venueCity: m.cidade,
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
          venueName: m.estadio,
          venueCity: m.cidade,
          homeTeamId,
          awayTeamId,
        },
      });

      insertedFixtures++;
    }

    if (this.redis) {
      try {
        await this.redis.delPattern('fixtures:*');
        await this.redis.delPattern('standings:*');
      } catch (err: any) {
        this.logger.warn(`[MARANHENSE-2027-SEEDER] Aviso ao invalidar cache Redis: ${err.message}`);
      }
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 8 clubes registrados para o Maranhense 2027.`;
    this.logger.log(`[MARANHENSE-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
