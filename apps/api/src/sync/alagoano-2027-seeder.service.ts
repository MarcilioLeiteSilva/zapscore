import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Alagoano2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Alagoano2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[ALAGOANO-2027-SEEDER] Verificando integridade das partidas de 2027 no bootstrap...');
    try {
      await this.seedAlagoano2027();
    } catch (err: any) {
      this.logger.error(`[ALAGOANO-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedAlagoano2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Campeonato Alagoano (77)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 77 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 77,
          name: 'Campeonato Alagoano',
          country: 'Brazil',
          logo: 'https://media.api-sports.io/football/leagues/77.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[ALAGOANO-2027-SEEDER] Liga 77 criada no banco.');
    }

    // 2. Upsert dos 8 Clubes Oficiais da Tabela Básica FAF 2027 com Escudos Verificados HTTP 200 (oGol CDN)
    const TEAMS_DEF = [
      {
        key: 'crb',
        externalId: 146,
        name: 'CRB',
        code: 'CRB',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3213_imgbank_1683649441.png',
      },
      {
        key: 'csa',
        externalId: 150,
        name: 'CSA',
        code: 'CSA',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3217_imgbank_1683649471.png',
      },
      {
        key: 'asa',
        externalId: 1207,
        name: 'ASA',
        code: 'ASA',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3116_imgbank_1783682390.png',
      },
      {
        key: 'murici',
        externalId: 1210,
        name: 'Murici SC',
        code: 'MUR',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3355_imgbank_1673452435.png',
      },
      {
        key: 'penedense',
        externalId: 22822,
        name: 'Penedense',
        code: 'PEN',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3391_imgbank.png',
      },
      {
        key: 'coruripe',
        externalId: 202707706,
        name: 'AA Coruripe',
        code: 'COR',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/3208_imgbank.png',
      },
      {
        key: 'cruzeiro_al',
        externalId: 18363,
        name: 'Cruzeiro-AL',
        code: 'CRU',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/24523_imgbank_1683640843.png',
      },
      {
        key: 'sporting_al',
        externalId: 202707708,
        name: 'Sporting FC',
        code: 'SPO',
        logo: 'https://cdn-img.staticzz.com/img/logos/equipas/93/389393_logo_sporting_fc.png',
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

    // 3. Upsert da Classificação Inicial (8 clubes zerados — Grupo Único / Grupo A)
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

    // 4. Verificar se as 28 partidas oficiais da 1ª Fase já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 28) {
      const msg = `Alagoano 2027 já possui ${existingCount} partidas cadastradas. Escudos e classificação sincronizados.`;
      this.logger.log(`[ALAGOANO-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[ALAGOANO-2027-SEEDER] Populando 8 clubes oficiais e 28 jogos da Tabela Básica FAF 2027...');

    // 5. As 28 Partidas Oficiais da 1ª Fase — Tabela Básica FAF (Emissão 25/11/2026)
    // PROIBIDO inserir jogos de Semifinais/Final com clubes fictícios antes da definição em campo.
    const MATCHES_SCHEDULE = [
      // 1ª Rodada (09/01 - Sáb ou 10/01 - Dom)
      { ref: 1, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'crb', away: 'sporting_al', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },
      { ref: 2, rod: '1ª Rodada', data: '2027-01-09T19:00:00Z', home: 'penedense', away: 'asa', estadio: 'Dr. Alfredo Leahy', cidade: 'Penedo' },
      { ref: 3, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'murici', away: 'csa', estadio: 'José Gomes da Costa', cidade: 'Murici' },
      { ref: 4, rod: '1ª Rodada', data: '2027-01-10T19:00:00Z', home: 'cruzeiro_al', away: 'coruripe', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },

      // 2ª Rodada (13/01 - Qua ou 14/01 - Qui)
      { ref: 5, rod: '2ª Rodada', data: '2027-01-13T23:00:00Z', home: 'asa', away: 'sporting_al', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },
      { ref: 6, rod: '2ª Rodada', data: '2027-01-13T23:00:00Z', home: 'crb', away: 'cruzeiro_al', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },
      { ref: 7, rod: '2ª Rodada', data: '2027-01-14T23:00:00Z', home: 'murici', away: 'penedense', estadio: 'José Gomes da Costa', cidade: 'Murici' },
      { ref: 8, rod: '2ª Rodada', data: '2027-01-14T23:00:00Z', home: 'coruripe', away: 'csa', estadio: 'Gerson Amaral', cidade: 'Coruripe' },

      // 3ª Rodada (16/01 - Sáb ou 17/01 - Dom)
      { ref: 9, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'csa', away: 'asa', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },
      { ref: 10, rod: '3ª Rodada', data: '2027-01-16T19:00:00Z', home: 'cruzeiro_al', away: 'murici', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },
      { ref: 11, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'penedense', away: 'crb', estadio: 'Dr. Alfredo Leahy', cidade: 'Penedo' },
      { ref: 12, rod: '3ª Rodada', data: '2027-01-17T19:00:00Z', home: 'sporting_al', away: 'coruripe', estadio: 'Estádio O Medalhão', cidade: 'Teotônio Vilela' },

      // 4ª Rodada (20/01 - Qua ou 21/01 - Qui)
      { ref: 13, rod: '4ª Rodada', data: '2027-01-20T23:00:00Z', home: 'csa', away: 'cruzeiro_al', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },
      { ref: 14, rod: '4ª Rodada', data: '2027-01-20T23:00:00Z', home: 'asa', away: 'murici', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },
      { ref: 15, rod: '4ª Rodada', data: '2027-01-21T23:00:00Z', home: 'sporting_al', away: 'penedense', estadio: 'Estádio O Medalhão', cidade: 'Teotônio Vilela' },
      { ref: 16, rod: '4ª Rodada', data: '2027-01-21T23:00:00Z', home: 'crb', away: 'coruripe', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },

      // 5ª Rodada — Rodada dos Clássicos (23/01 - Sáb ou 24/01 - Dom)
      { ref: 17, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'crb', away: 'csa', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },
      { ref: 18, rod: '5ª Rodada', data: '2027-01-23T19:00:00Z', home: 'murici', away: 'sporting_al', estadio: 'José Gomes da Costa', cidade: 'Murici' },
      { ref: 19, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'cruzeiro_al', away: 'asa', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },
      { ref: 20, rod: '5ª Rodada', data: '2027-01-24T19:00:00Z', home: 'coruripe', away: 'penedense', estadio: 'Gerson Amaral', cidade: 'Coruripe' },

      // 6ª Rodada (30/01 - Sáb ou 31/01 - Dom)
      { ref: 21, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'asa', away: 'crb', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },
      { ref: 22, rod: '6ª Rodada', data: '2027-01-30T19:00:00Z', home: 'penedense', away: 'cruzeiro_al', estadio: 'Dr. Alfredo Leahy', cidade: 'Penedo' },
      { ref: 23, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'coruripe', away: 'murici', estadio: 'Gerson Amaral', cidade: 'Coruripe' },
      { ref: 24, rod: '6ª Rodada', data: '2027-01-31T19:00:00Z', home: 'csa', away: 'sporting_al', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },

      // 7ª Rodada — Rodada de Combate ao Racismo (06/02 - Sáb ou 07/02 - Dom)
      { ref: 25, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'csa', away: 'penedense', estadio: 'Estádio Rei Pelé', cidade: 'Maceió' },
      { ref: 26, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'murici', away: 'crb', estadio: 'José Gomes da Costa', cidade: 'Murici' },
      { ref: 27, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'asa', away: 'coruripe', estadio: 'Coaracy da Mata Fonseca', cidade: 'Arapiraca' },
      { ref: 28, rod: '7ª Rodada', data: '2027-02-06T19:00:00Z', home: 'sporting_al', away: 'cruzeiro_al', estadio: 'Estádio O Medalhão', cidade: 'Teotônio Vilela' },
    ];

    let insertedFixtures = 0;

    for (const m of MATCHES_SCHEDULE) {
      const extId = 202707700 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[ALAGOANO-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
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

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 8 clubes registrados para o Alagoano 2027.`;
    this.logger.log(`[ALAGOANO-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
