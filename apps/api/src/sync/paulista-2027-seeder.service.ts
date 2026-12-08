import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Paulista2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Paulista2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[PAULISTA-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedPaulista2027();
    } catch (err: any) {
      this.logger.error(`[PAULISTA-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedPaulista2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Campeonato Paulista A1 (475)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 475 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 475,
          name: 'Campeonato Paulista A1',
          country: 'Brazil',
          logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/475.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[PAULISTA-2027-SEEDER] Liga 475 criada no banco.');
    }

    // 2. Upsert dos 16 Clubes Oficiais do Paulistão Sil 2027 (FPF)
    // Restaurando e protegendo os externalIds canônicos (incluindo Mirassol=7848 e Ferroviária=7826)
    const TEAMS_DEF = [
      // Pote A
      { key: 'corinthians', externalId: 131, name: 'Corinthians', code: 'COR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/131.png', estadio: 'Neo Química Arena', cidade: 'São Paulo' },
      { key: 'palmeiras', externalId: 121, name: 'Palmeiras', code: 'PAL', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/121.png', estadio: 'Allianz Parque', cidade: 'São Paulo' },
      { key: 'santos', externalId: 128, name: 'Santos', code: 'SAN', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/128.png', estadio: 'Vila Belmiro', cidade: 'Santos' },
      { key: 'sao_paulo', externalId: 126, name: 'São Paulo', code: 'SAO', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/126.png', estadio: 'MorumBIS', cidade: 'São Paulo' },
      // Pote B
      { key: 'novorizontino', externalId: 7834, name: 'Novorizontino', code: 'NOV', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7834.png', estadio: 'Dr. Jorge Ismael de Biasi', cidade: 'Novo Horizonte' },
      { key: 'portuguesa', externalId: 1214, name: 'Portuguesa', code: 'POR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/1214.png', estadio: 'Canindé', cidade: 'São Paulo' },
      { key: 'bragantino', externalId: 794, name: 'Red Bull Bragantino', code: 'RBB', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/794.png', estadio: 'Nabi Abi Chedid', cidade: 'Bragança Paulista' },
      { key: 'capivariano', externalId: 10030, name: 'Capivariano', code: 'CAP', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10030.png', estadio: 'Arena Capivari', cidade: 'Capivari' },
      // Pote C
      { key: 'guarani', externalId: 138, name: 'Guarani', code: 'GUA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/138.png', estadio: 'Brinco de Ouro', cidade: 'Campinas' },
      { key: 'botafogo_sp', externalId: 2618, name: 'Botafogo-SP', code: 'BOT', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2618.png', estadio: 'Santa Cruz', cidade: 'Ribeirão Preto' },
      { key: 'mirassol', externalId: 7848, name: 'Mirassol', code: 'MIR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7848.png', estadio: 'José Maria de Campos Maia', cidade: 'Mirassol' },
      { key: 'primavera', externalId: 10039, name: 'Primavera', code: 'PRI', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10039.png', estadio: 'Ítalo Mário Limongi', cidade: 'Indaiatuba' },
      // Pote D
      { key: 'sao_bernardo', externalId: 7865, name: 'São Bernardo', code: 'SBE', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7865.png', estadio: '1º de Maio', cidade: 'São Bernardo do Campo' },
      { key: 'noroeste', externalId: 10037, name: 'Noroeste', code: 'NOR', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10037.png', estadio: 'Alfredo de Castilho', cidade: 'Bauru' },
      { key: 'juventus', externalId: 10019, name: 'Juventus', code: 'JUV', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10019.png', estadio: 'Rua Javari', cidade: 'São Paulo' },
      { key: 'ferroviaria', externalId: 7826, name: 'Ferroviária', code: 'FER', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7826.png', estadio: 'Fonte Luminosa', cidade: 'Araraquara' },
    ];

    const teamDbMap = new Map<string, string>(); // key -> team.id (UUID)
    const teamMetaMap = new Map<string, { estadio: string; cidade: string }>();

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
      teamMetaMap.set(t.key, { estadio: t.estadio, cidade: t.cidade });
    }

    // 3. Upsert da Classificação Inicial (16 clubes zerados — Tabela Única estilo Champions League)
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

    // 4. Verificar se os 64 jogos oficiais da 1ª Fase já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 64) {
      const msg = `Paulistão 2027 clubes verificados e já possui ${existingCount} partidas cadastradas.`;
      this.logger.log(`[PAULISTA-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[PAULISTA-2027-SEEDER] Populando 64 partidas oficiais da Tabela Básica FPF 2027 (8 rodadas)...');

    // 5. As 64 Partidas Oficiais da Tabela FPF — Paulistão Sil 2027 (8 Rodadas x 8 Jogos)
    const MATCHES_SCHEDULE = [
      // Rodada 01 — Domingo, 10/01/2027
      { ref: 1, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'juventus', away: 'sao_bernardo' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'capivariano', away: 'palmeiras' },
      { ref: 3, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'corinthians', away: 'novorizontino' },
      { ref: 4, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'primavera', away: 'botafogo_sp' },
      { ref: 5, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'ferroviaria', away: 'portuguesa' },
      { ref: 6, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'bragantino', away: 'noroeste' },
      { ref: 7, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'santos', away: 'guarani' },
      { ref: 8, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'sao_paulo', away: 'mirassol' },

      // Rodada 02 — Quarta-feira, 13/01/2027
      { ref: 9, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'botafogo_sp', away: 'juventus' },
      { ref: 10, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'noroeste', away: 'corinthians' },
      { ref: 11, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'guarani', away: 'bragantino' },
      { ref: 12, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'mirassol', away: 'ferroviaria' },
      { ref: 13, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'novorizontino', away: 'capivariano' },
      { ref: 14, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'palmeiras', away: 'santos' },
      { ref: 15, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'portuguesa', away: 'sao_paulo' },
      { ref: 16, rod: '2ª Rodada', data: '2027-01-13T22:00:00Z', home: 'sao_bernardo', away: 'primavera' },

      // Rodada 03 — Domingo, 17/01/2027
      { ref: 17, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'botafogo_sp', away: 'guarani' },
      { ref: 18, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'capivariano', away: 'sao_bernardo' },
      { ref: 19, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'primavera', away: 'palmeiras' },
      { ref: 20, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'ferroviaria', away: 'noroeste' },
      { ref: 21, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'novorizontino', away: 'bragantino' },
      { ref: 22, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'portuguesa', away: 'mirassol' },
      { ref: 23, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'santos', away: 'juventus' },
      { ref: 24, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'sao_paulo', away: 'corinthians' },

      // Rodada 04 — Quarta-feira, 20/01/2027
      { ref: 25, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'juventus', away: 'ferroviaria' },
      { ref: 26, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'corinthians', away: 'capivariano' },
      { ref: 27, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'noroeste', away: 'primavera' },
      { ref: 28, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'guarani', away: 'palmeiras' },
      { ref: 29, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'mirassol', away: 'botafogo_sp' },
      { ref: 30, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'bragantino', away: 'portuguesa' },
      { ref: 31, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'santos', away: 'sao_paulo' },
      { ref: 32, rod: '4ª Rodada', data: '2027-01-20T22:00:00Z', home: 'sao_bernardo', away: 'novorizontino' },

      // Rodada 05 — Domingo, 24/01/2027
      { ref: 33, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'botafogo_sp', away: 'novorizontino' },
      { ref: 34, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'capivariano', away: 'bragantino' },
      { ref: 35, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'corinthians', away: 'santos' },
      { ref: 36, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'guarani', away: 'noroeste' },
      { ref: 37, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'mirassol', away: 'primavera' },
      { ref: 38, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'palmeiras', away: 'ferroviaria' },
      { ref: 39, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'portuguesa', away: 'juventus' },
      { ref: 40, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'sao_bernardo', away: 'sao_paulo' },

      // Rodada 06 — Domingo, 31/01/2027
      { ref: 41, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'juventus', away: 'mirassol' },
      { ref: 42, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'noroeste', away: 'sao_bernardo' },
      { ref: 43, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'primavera', away: 'capivariano' },
      { ref: 44, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'ferroviaria', away: 'guarani' },
      { ref: 45, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'novorizontino', away: 'portuguesa' },
      { ref: 46, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'palmeiras', away: 'corinthians' },
      { ref: 47, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'bragantino', away: 'santos' },
      { ref: 48, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'sao_paulo', away: 'botafogo_sp' },

      // Rodada 07 — Sábado, 06/02/2027
      { ref: 49, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'juventus', away: 'novorizontino' },
      { ref: 50, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'capivariano', away: 'noroeste' },
      { ref: 51, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'corinthians', away: 'primavera' },
      { ref: 52, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'guarani', away: 'mirassol' },
      { ref: 53, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'bragantino', away: 'ferroviaria' },
      { ref: 54, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'santos', away: 'portuguesa' },
      { ref: 55, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'sao_bernardo', away: 'botafogo_sp' },
      { ref: 56, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'sao_paulo', away: 'palmeiras' },

      // Rodada 08 — Domingo, 14/02/2027
      { ref: 57, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'botafogo_sp', away: 'corinthians' },
      { ref: 58, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'noroeste', away: 'juventus' },
      { ref: 59, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'primavera', away: 'guarani' },
      { ref: 60, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'ferroviaria', away: 'sao_bernardo' },
      { ref: 61, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'mirassol', away: 'santos' },
      { ref: 62, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'novorizontino', away: 'sao_paulo' },
      { ref: 63, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'palmeiras', away: 'bragantino' },
      { ref: 64, rod: '8ª Rodada', data: '2027-02-14T19:00:00Z', home: 'portuguesa', away: 'capivariano' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202747500 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);
      const venue = teamMetaMap.get(m.home) ?? { estadio: 'A definir', cidade: 'São Paulo' };

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[PAULISTA-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: new Date(m.data),
          round: m.rod,
          venueName: venue.estadio,
          venueCity: venue.cidade,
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
          venueName: venue.estadio,
          venueCity: venue.cidade,
          homeTeamId,
          awayTeamId,
        },
      });

      insertedFixtures++;
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 16 clubes registrados para o Paulistão 2027.`;
    this.logger.log(`[PAULISTA-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
