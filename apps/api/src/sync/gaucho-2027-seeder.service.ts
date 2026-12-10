import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Gaucho2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Gaucho2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[GAUCHO-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedGaucho2027();
    } catch (err: any) {
      this.logger.error(`[GAUCHO-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedGaucho2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Campeonato Gaúcho Série A (477)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 477 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 477,
          name: 'Campeonato Gaúcho Série A',
          country: 'Brazil',
          logo: 'https://wsrv.nl/?url=media.api-sports.io/football/leagues/477.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[GAUCHO-2027-SEEDER] Liga 477 criada no banco.');
    }

    // 2. Upsert dos 12 Clubes Oficiais do Gauchão 2027 (FGF)
    // Grupo A (Grupo 1): Grêmio, Caxias, Guarany, Passo Fundo, Monsoon, São José
    // Grupo B (Grupo 2): Internacional, Brasil-Pel, Juventude, Ypiranga, Novo Hamburgo, São Luiz
    const TEAMS_DEF = [
      // Grupo A (Grupo 1)
      { key: 'gremio', externalId: 130, name: 'Grêmio', code: 'GRE', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/130.png' },
      { key: 'caxias', externalId: 7770, name: 'Caxias', code: 'CAX', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/7770.png' },
      { key: 'guarany', externalId: 10049, name: 'Guarany de Bagé', code: 'GUA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10049.png' },
      { key: 'passo_fundo', externalId: 10053, name: 'Passo Fundo', code: 'PAS', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10053.png' },
      { key: 'monsoon', externalId: 21233, name: 'Monsoon', code: 'MON', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/21233.png' },
      { key: 'sao_jose', externalId: 2232, name: 'São José', code: 'SJO', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/2232.png' },
      // Grupo B (Grupo 2)
      { key: 'internacional', externalId: 119, name: 'Internacional', code: 'INT', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/119.png' },
      { key: 'brasil_pel', externalId: 141, name: 'Brasil de Pelotas', code: 'GEB', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/141.png' },
      { key: 'juventude', externalId: 152, name: 'Juventude', code: 'JUV', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/152.png' },
      { key: 'ypiranga', externalId: 1221, name: 'Ypiranga', code: 'YPI', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/1221.png' },
      { key: 'novo_hamburgo', externalId: 1199, name: 'Novo Hamburgo', code: 'NHA', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/1199.png' },
      { key: 'sao_luiz', externalId: 10004, name: 'São Luiz', code: 'SLU', logo: 'https://wsrv.nl/?url=media.api-sports.io/football/teams/10004.png' },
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

    // 3. Upsert da Classificação Inicial (12 clubes zerados)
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

    // 4. Verificar se os 36 jogos oficiais da 1ª Fase já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 36) {
      const msg = `Gauchão 2027 clubes verificados e já possui ${existingCount} partidas cadastradas.`;
      this.logger.log(`[GAUCHO-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[GAUCHO-2027-SEEDER] Populando 36 partidas oficiais da Tabela Básica FGF 2027 (6 rodadas)...');

    // 5. As 36 Partidas Oficiais da 1ª Fase (Tabela Básica FGF — Gauchão 2027)
    // Confronto exclusivo Grupo A x Grupo B em turno único (6 rodadas x 6 jogos).
    const MATCHES_SCHEDULE = [
      // 1ª Rodada — 09 ou 10/01 (Sáb ou Dom)
      { ref: 1, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'sao_jose', away: 'internacional', estadio: 'Francisco Novelletto', cidade: 'Porto Alegre' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'gremio', away: 'ypiranga', estadio: 'Arena do Grêmio', cidade: 'Porto Alegre' },
      { ref: 3, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'passo_fundo', away: 'novo_hamburgo', estadio: 'RazãoInfo Vermelhão da Serra', cidade: 'Passo Fundo' },
      { ref: 4, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'monsoon', away: 'brasil_pel', estadio: 'Montanha dos Vinhedos', cidade: 'Bento Gonçalves' },
      { ref: 5, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'guarany', away: 'juventude', estadio: "Estrela D'Alva", cidade: 'Bagé' },
      { ref: 6, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'caxias', away: 'sao_luiz', estadio: 'Centenário', cidade: 'Caxias do Sul' },

      // 2ª Rodada — 13 ou 14/01 (Qua ou Qui)
      { ref: 7, rod: '2ª Rodada', data: '2027-01-14T22:00:00Z', home: 'brasil_pel', away: 'caxias', estadio: 'Bento Freitas', cidade: 'Pelotas' },
      { ref: 8, rod: '2ª Rodada', data: '2027-01-14T22:00:00Z', home: 'sao_luiz', away: 'passo_fundo', estadio: '19 de Outubro', cidade: 'Ijuí' },
      { ref: 9, rod: '2ª Rodada', data: '2027-01-14T22:00:00Z', home: 'internacional', away: 'monsoon', estadio: 'Beira-Rio', cidade: 'Porto Alegre' },
      { ref: 10, rod: '2ª Rodada', data: '2027-01-14T22:00:00Z', home: 'novo_hamburgo', away: 'gremio', estadio: 'Estádio do Vale', cidade: 'Novo Hamburgo' },
      { ref: 11, rod: '2ª Rodada', data: '2027-01-14T22:00:00Z', home: 'juventude', away: 'sao_jose', estadio: 'Alfredo Jaconi', cidade: 'Caxias do Sul' },
      { ref: 12, rod: '2ª Rodada', data: '2027-01-14T22:00:00Z', home: 'ypiranga', away: 'guarany', estadio: 'Colosso da Lagoa', cidade: 'Erechim' },

      // 3ª Rodada — 16 ou 17/01 (Sáb ou Dom)
      { ref: 13, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'internacional', away: 'guarany', estadio: 'Beira-Rio', cidade: 'Porto Alegre' },
      { ref: 14, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'sao_luiz', away: 'gremio', estadio: '19 de Outubro', cidade: 'Ijuí' },
      { ref: 15, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'ypiranga', away: 'monsoon', estadio: 'Colosso da Lagoa', cidade: 'Erechim' },
      { ref: 16, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'novo_hamburgo', away: 'caxias', estadio: 'Estádio do Vale', cidade: 'Novo Hamburgo' },
      { ref: 17, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'brasil_pel', away: 'sao_jose', estadio: 'Bento Freitas', cidade: 'Pelotas' },
      { ref: 18, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'juventude', away: 'passo_fundo', estadio: 'Alfredo Jaconi', cidade: 'Caxias do Sul' },

      // 4ª Rodada — 20 ou 21/01 (Qua ou Qui — Clássico Gre-Nal)
      { ref: 19, rod: '4ª Rodada', data: '2027-01-21T22:00:00Z', home: 'guarany', away: 'brasil_pel', estadio: "Estrela D'Alva", cidade: 'Bagé' },
      { ref: 20, rod: '4ª Rodada', data: '2027-01-21T22:00:00Z', home: 'gremio', away: 'internacional', estadio: 'Arena do Grêmio', cidade: 'Porto Alegre' },
      { ref: 21, rod: '4ª Rodada', data: '2027-01-21T22:00:00Z', home: 'monsoon', away: 'novo_hamburgo', estadio: 'Montanha dos Vinhedos', cidade: 'Bento Gonçalves' },
      { ref: 22, rod: '4ª Rodada', data: '2027-01-21T22:00:00Z', home: 'caxias', away: 'juventude', estadio: 'Centenário', cidade: 'Caxias do Sul' },
      { ref: 23, rod: '4ª Rodada', data: '2027-01-21T22:00:00Z', home: 'sao_jose', away: 'sao_luiz', estadio: 'Francisco Novelletto', cidade: 'Porto Alegre' },
      { ref: 24, rod: '4ª Rodada', data: '2027-01-21T22:00:00Z', home: 'passo_fundo', away: 'ypiranga', estadio: 'RazãoInfo Vermelhão da Serra', cidade: 'Passo Fundo' },

      // 5ª Rodada — 23 ou 24/01 (Sáb ou Dom)
      { ref: 25, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'gremio', away: 'brasil_pel', estadio: 'Arena do Grêmio', cidade: 'Porto Alegre' },
      { ref: 26, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'guarany', away: 'sao_luiz', estadio: "Estrela D'Alva", cidade: 'Bagé' },
      { ref: 27, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'passo_fundo', away: 'internacional', estadio: 'RazãoInfo Vermelhão da Serra', cidade: 'Passo Fundo' },
      { ref: 28, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'caxias', away: 'ypiranga', estadio: 'Centenário', cidade: 'Caxias do Sul' },
      { ref: 29, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'monsoon', away: 'juventude', estadio: 'Montanha dos Vinhedos', cidade: 'Bento Gonçalves' },
      { ref: 30, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'sao_jose', away: 'novo_hamburgo', estadio: 'Francisco Novelletto', cidade: 'Porto Alegre' },

      // 6ª Rodada — 31/01 (Domingo — Rodada simultânea)
      { ref: 31, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'sao_luiz', away: 'monsoon', estadio: '19 de Outubro', cidade: 'Ijuí' },
      { ref: 32, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'novo_hamburgo', away: 'guarany', estadio: 'Estádio do Vale', cidade: 'Novo Hamburgo' },
      { ref: 33, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'internacional', away: 'caxias', estadio: 'Beira-Rio', cidade: 'Porto Alegre' },
      { ref: 34, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'juventude', away: 'gremio', estadio: 'Alfredo Jaconi', cidade: 'Caxias do Sul' },
      { ref: 35, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'brasil_pel', away: 'passo_fundo', estadio: 'Bento Freitas', cidade: 'Pelotas' },
      { ref: 36, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'ypiranga', away: 'sao_jose', estadio: 'Colosso da Lagoa', cidade: 'Erechim' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202747700 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[GAUCHO-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: new Date(m.data),
          round: m.rod,
          venueName: m.estadio,
          venueCity: m.cidade,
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
          venueName: m.estadio,
          venueCity: m.cidade,
          homeTeamId,
          awayTeamId,
        },
      });

      insertedFixtures++;
    }

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 12 clubes registrados para o Gauchão 2027.`;
    this.logger.log(`[GAUCHO-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
