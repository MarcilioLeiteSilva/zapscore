import { Injectable, Logger, OnApplicationBootstrap, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class Carioca2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Carioca2027SeederService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async onApplicationBootstrap() {
    this.logger.log('[CARIOCA-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedCarioca2027();
    } catch (err: any) {
      this.logger.error(`[CARIOCA-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedCarioca2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    try {
      return await this._executeSeed();
    } catch (err: any) {
      this.logger.error(`[CARIOCA-2027-SEEDER] ERRO FATAL: ${err.message}`, err.stack);
      return { success: false, fixturesCount: 0, message: `Erro: ${err.message}` };
    }
  }

  private async _executeSeed(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou atualizar a liga Campeonato Carioca Série A (624)
    const league = await this.prisma.league.upsert({
      where: { externalId: 624 },
      update: {
        name: 'Campeonato Carioca Série A',
        country: 'Brasil',
        logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/624.png',
        season: 2027,
      },
      create: {
        externalId: 624,
        name: 'Campeonato Carioca Série A',
        country: 'Brasil',
        logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/624.png',
        type: 'League',
        season: 2027,
      },
    });

    // 2. Os 12 clubes oficiais da FERJ Série A 2027 (Grupo A e Grupo B)
    const TEAMS_DEF = [
      // Grupo A
      { key: 'bangu', externalId: 7854, name: 'Bangu', code: 'BAN', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7854.png' },
      { key: 'flamengo', externalId: 127, name: 'Flamengo', code: 'FLA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/127.png' },
      { key: 'nova_iguacu', externalId: 7782, name: 'Nova Iguaçu', code: 'NIG', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7782.png' },
      { key: 'sampaio_rj', externalId: 13115, name: 'Sampaio Corrêa RJ', code: 'SCR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/13115.png' },
      { key: 'vasco', externalId: 133, name: 'Vasco da Gama', code: 'VAS', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/133.png' },
      { key: 'volta_redonda', externalId: 7814, name: 'Volta Redonda', code: 'VRE', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7814.png' },
      // Grupo B
      { key: 'americano', externalId: 2203, name: 'Americano', code: 'AME', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2203.png' },
      { key: 'boavista', externalId: 2206, name: 'Boavista', code: 'BOA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2206.png' },
      { key: 'botafogo', externalId: 120, name: 'Botafogo', code: 'BOT', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/120.png' },
      { key: 'fluminense', externalId: 124, name: 'Fluminense', code: 'FLU', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/124.png' },
      { key: 'madureira', externalId: 7780, name: 'Madureira', code: 'MAD', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7780.png' },
      { key: 'portuguesa_rj', externalId: 7835, name: 'Portuguesa RJ', code: 'POR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7835.png' },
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

    // 3. Upsert da Classificação Inicial (12 clubes zerados para 2027)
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

    // 4. As 36 Partidas Oficiais da Taça Guanabara FERJ 2027 (6 Rodadas x 6 Jogos - Grupo A x Grupo B)
    // Horários em UTC (BRT + 3h) respeitando rigorosamente as datas-base da tabela oficial
    const MATCHES_SCHEDULE = [
      // 1ª RODADA (13-14/Jan - Qua/Qui)
      { ref: 1, rod: 'Taça Guanabara - 1ª Rodada', data: '2027-01-13T22:00:00Z', home: 'flamengo', away: 'boavista', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 2, rod: 'Taça Guanabara - 1ª Rodada', data: '2027-01-13T22:00:00Z', home: 'vasco', away: 'madureira', estadio: 'Estádio São Januário', cidade: 'Rio de Janeiro' },
      { ref: 3, rod: 'Taça Guanabara - 1ª Rodada', data: '2027-01-13T19:00:00Z', home: 'bangu', away: 'portuguesa_rj', estadio: 'Estádio Moça Bonita', cidade: 'Rio de Janeiro' },
      { ref: 4, rod: 'Taça Guanabara - 1ª Rodada', data: '2027-01-14T22:00:00Z', home: 'botafogo', away: 'sampaio_rj', estadio: 'Estádio Nilton Santos', cidade: 'Rio de Janeiro' },
      { ref: 5, rod: 'Taça Guanabara - 1ª Rodada', data: '2027-01-14T22:00:00Z', home: 'fluminense', away: 'volta_redonda', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 6, rod: 'Taça Guanabara - 1ª Rodada', data: '2027-01-14T19:00:00Z', home: 'nova_iguacu', away: 'americano', estadio: 'Estádio Jânio Moraes', cidade: 'Nova Iguaçu' },

      // 2ª RODADA (16-17/Jan - Sáb/Dom)
      { ref: 7, rod: 'Taça Guanabara - 2ª Rodada', data: '2027-01-16T21:00:00Z', home: 'portuguesa_rj', away: 'flamengo', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 8, rod: 'Taça Guanabara - 2ª Rodada', data: '2027-01-16T19:00:00Z', home: 'boavista', away: 'vasco', estadio: 'Estádio Elcyr Resende', cidade: 'Saquarema' },
      { ref: 9, rod: 'Taça Guanabara - 2ª Rodada', data: '2027-01-16T21:30:00Z', home: 'botafogo', away: 'bangu', estadio: 'Estádio Nilton Santos', cidade: 'Rio de Janeiro' },
      { ref: 10, rod: 'Taça Guanabara - 2ª Rodada', data: '2027-01-17T19:00:00Z', home: 'americano', away: 'sampaio_rj', estadio: 'Estádio Cláudio Moacyr', cidade: 'Macaé' },
      { ref: 11, rod: 'Taça Guanabara - 2ª Rodada', data: '2027-01-17T19:00:00Z', home: 'madureira', away: 'volta_redonda', estadio: 'Estádio Aniceto Moscoso', cidade: 'Rio de Janeiro' },
      { ref: 12, rod: 'Taça Guanabara - 2ª Rodada', data: '2027-01-17T21:00:00Z', home: 'nova_iguacu', away: 'fluminense', estadio: 'A Definir', cidade: 'Rio de Janeiro' },

      // 3ª RODADA (20-21/Jan - Qua/Qui)
      { ref: 13, rod: 'Taça Guanabara - 3ª Rodada', data: '2027-01-20T22:00:00Z', home: 'americano', away: 'flamengo', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 14, rod: 'Taça Guanabara - 3ª Rodada', data: '2027-01-20T19:00:00Z', home: 'bangu', away: 'madureira', estadio: 'Estádio Moça Bonita', cidade: 'Rio de Janeiro' },
      { ref: 15, rod: 'Taça Guanabara - 3ª Rodada', data: '2027-01-20T22:00:00Z', home: 'sampaio_rj', away: 'fluminense', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 16, rod: 'Taça Guanabara - 3ª Rodada', data: '2027-01-21T19:00:00Z', home: 'portuguesa_rj', away: 'nova_iguacu', estadio: 'Estádio Luso-Brasileiro', cidade: 'Rio de Janeiro' },
      { ref: 17, rod: 'Taça Guanabara - 3ª Rodada', data: '2027-01-21T22:00:00Z', home: 'vasco', away: 'botafogo', estadio: 'Estádio São Januário', cidade: 'Rio de Janeiro' },
      { ref: 18, rod: 'Taça Guanabara - 3ª Rodada', data: '2027-01-21T21:00:00Z', home: 'volta_redonda', away: 'boavista', estadio: 'Estádio Raulino de Oliveira', cidade: 'Volta Redonda' },

      // 4ª RODADA (23-24/Jan - Sáb/Dom)
      { ref: 19, rod: 'Taça Guanabara - 4ª Rodada', data: '2027-01-23T21:00:00Z', home: 'fluminense', away: 'vasco', estadio: 'Estádio do Maracanã', cidade: 'Rio de Janeiro' },
      { ref: 20, rod: 'Taça Guanabara - 4ª Rodada', data: '2027-01-24T21:00:00Z', home: 'flamengo', away: 'madureira', estadio: 'Estádio do Maracanã', cidade: 'Rio de Janeiro' },
      { ref: 21, rod: 'Taça Guanabara - 4ª Rodada', data: '2027-01-23T19:00:00Z', home: 'sampaio_rj', away: 'portuguesa_rj', estadio: 'Estádio Lourival Gomes', cidade: 'Saquarema' },
      { ref: 22, rod: 'Taça Guanabara - 4ª Rodada', data: '2027-01-23T21:00:00Z', home: 'volta_redonda', away: 'americano', estadio: 'Estádio Raulino de Oliveira', cidade: 'Volta Redonda' },
      { ref: 23, rod: 'Taça Guanabara - 4ª Rodada', data: '2027-01-24T19:00:00Z', home: 'nova_iguacu', away: 'botafogo', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 24, rod: 'Taça Guanabara - 4ª Rodada', data: '2027-01-24T19:00:00Z', home: 'boavista', away: 'bangu', estadio: 'Estádio Elcyr Resende', cidade: 'Saquarema' },

      // 5ª RODADA (30-31/Jan - Sáb/Dom)
      { ref: 25, rod: 'Taça Guanabara - 5ª Rodada', data: '2027-01-30T21:00:00Z', home: 'botafogo', away: 'flamengo', estadio: 'Estádio Nilton Santos', cidade: 'Rio de Janeiro' },
      { ref: 26, rod: 'Taça Guanabara - 5ª Rodada', data: '2027-01-30T19:00:00Z', home: 'americano', away: 'vasco', estadio: 'A Definir', cidade: 'Rio de Janeiro' },
      { ref: 27, rod: 'Taça Guanabara - 5ª Rodada', data: '2027-01-31T21:00:00Z', home: 'fluminense', away: 'bangu', estadio: 'Estádio do Maracanã', cidade: 'Rio de Janeiro' },
      { ref: 28, rod: 'Taça Guanabara - 5ª Rodada', data: '2027-01-30T19:00:00Z', home: 'madureira', away: 'sampaio_rj', estadio: 'Estádio Aniceto Moscoso', cidade: 'Rio de Janeiro' },
      { ref: 29, rod: 'Taça Guanabara - 5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'portuguesa_rj', away: 'volta_redonda', estadio: 'Estádio Luso-Brasileiro', cidade: 'Rio de Janeiro' },
      { ref: 30, rod: 'Taça Guanabara - 5ª Rodada', data: '2027-01-31T19:00:00Z', home: 'boavista', away: 'nova_iguacu', estadio: 'Estádio Elcyr Resende', cidade: 'Saquarema' },

      // 6ª RODADA (06-07/Fev - Sáb/Dom)
      { ref: 31, rod: 'Taça Guanabara - 6ª Rodada', data: '2027-02-07T21:00:00Z', home: 'flamengo', away: 'fluminense', estadio: 'Estádio do Maracanã', cidade: 'Rio de Janeiro' },
      { ref: 32, rod: 'Taça Guanabara - 6ª Rodada', data: '2027-02-06T21:00:00Z', home: 'vasco', away: 'portuguesa_rj', estadio: 'Estádio São Januário', cidade: 'Rio de Janeiro' },
      { ref: 33, rod: 'Taça Guanabara - 6ª Rodada', data: '2027-02-06T19:00:00Z', home: 'bangu', away: 'americano', estadio: 'Estádio Moça Bonita', cidade: 'Rio de Janeiro' },
      { ref: 34, rod: 'Taça Guanabara - 6ª Rodada', data: '2027-02-06T19:00:00Z', home: 'sampaio_rj', away: 'boavista', estadio: 'Estádio Lourival Gomes', cidade: 'Saquarema' },
      { ref: 35, rod: 'Taça Guanabara - 6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'volta_redonda', away: 'botafogo', estadio: 'Estádio Raulino de Oliveira', cidade: 'Volta Redonda' },
      { ref: 36, rod: 'Taça Guanabara - 6ª Rodada', data: '2027-02-07T19:00:00Z', home: 'madureira', away: 'nova_iguacu', estadio: 'Estádio Aniceto Moscoso', cidade: 'Rio de Janeiro' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202762400 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[CARIOCA-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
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
        this.logger.warn(`[CARIOCA-2027-SEEDER] Aviso ao invalidar cache Redis: ${err.message}`);
      }
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 12 clubes registrados para o Carioca 2027.`;
    this.logger.log(`[CARIOCA-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
