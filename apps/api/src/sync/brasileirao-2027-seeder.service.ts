import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class Brasileirao2027SeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(Brasileirao2027SeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log('[BRASILEIRAO-2027-SEEDER] Verificando integridade das partidas da Série A 2027 no bootstrap...');
    try {
      await this.seedBrasileirao2027();
    } catch (err: any) {
      this.logger.error(`[BRASILEIRAO-2027-SEEDER] Falha ao verificar/popular 2027: ${err.message}`, err.stack);
    }
  }

  async seedBrasileirao2027(): Promise<{ success: boolean; fixturesCount: number; message: string }> {
    // 1. Obter ou criar a liga Brasileirão Série A (71)
    let league = await this.prisma.league.findUnique({
      where: { externalId: 71 },
    });

    if (!league) {
      league = await this.prisma.league.create({
        data: {
          externalId: 71,
          name: 'Brasileirão Série A',
          country: 'Brazil',
          logo: 'https://media.api-sports.io/football/leagues/71.png',
          type: 'League',
          season: 2027,
        },
      });
      this.logger.log('[BRASILEIRAO-2027-SEEDER] Liga 71 criada no banco.');
    }

    // 2. Garantir existência dos 20 Clubes Oficiais da Série A 2027 (Tabela Básica CBF 19/12/2026)
    // update: {} preserva escudos/nomes já configurados pelos estaduais sem efeitos colaterais
    const TEAMS_DEF = [
      {
            "key": "athletico_pr",
            "externalId": 134,
            "name": "Athletico-PR",
            "code": "CAP",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/134.png"
      },
      {
            "key": "atletico_mg",
            "externalId": 1062,
            "name": "Atlético-MG",
            "code": "CAM",
            "logo": "https://media.api-sports.io/football/teams/1062.png"
      },
      {
            "key": "bahia",
            "externalId": 118,
            "name": "Bahia",
            "code": "BAH",
            "logo": "https://media.api-sports.io/football/teams/118.png"
      },
      {
            "key": "corinthians",
            "externalId": 131,
            "name": "Corinthians",
            "code": "COR",
            "logo": "https://media.api-sports.io/football/teams/131.png"
      },
      {
            "key": "coritiba",
            "externalId": 147,
            "name": "Coritiba",
            "code": "CFC",
            "logo": "https://media.api-sports.io/football/teams/147.png"
      },
      {
            "key": "cruzeiro",
            "externalId": 135,
            "name": "Cruzeiro",
            "code": "CRU",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/135.png"
      },
      {
            "key": "flamengo",
            "externalId": 127,
            "name": "Flamengo",
            "code": "FLA",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/127.png"
      },
      {
            "key": "fluminense",
            "externalId": 124,
            "name": "Fluminense",
            "code": "FLU",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/124.png"
      },
      {
            "key": "fortaleza",
            "externalId": 154,
            "name": "Fortaleza",
            "code": "FOR",
            "logo": "https://media.api-sports.io/football/teams/154.png"
      },
      {
            "key": "gremio",
            "externalId": 130,
            "name": "Grêmio",
            "code": "GRE",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/130.png"
      },
      {
            "key": "juventude",
            "externalId": 152,
            "name": "Juventude",
            "code": "JUV",
            "logo": "https://media.api-sports.io/football/teams/152.png"
      },
      {
            "key": "mirassol",
            "externalId": 7848,
            "name": "Mirassol",
            "code": "MIR",
            "logo": "https://media.api-sports.io/football/teams/7848.png"
      },
      {
            "key": "novorizontino",
            "externalId": 7834,
            "name": "Novorizontino",
            "code": "NOV",
            "logo": "https://media.api-sports.io/football/teams/7834.png"
      },
      {
            "key": "palmeiras",
            "externalId": 121,
            "name": "Palmeiras",
            "code": "PAL",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/121.png"
      },
      {
            "key": "bragantino",
            "externalId": 794,
            "name": "Red Bull Bragantino",
            "code": "RBB",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/794.png"
      },
      {
            "key": "santos",
            "externalId": 128,
            "name": "Santos",
            "code": "SAN",
            "logo": "https://media.api-sports.io/football/teams/128.png"
      },
      {
            "key": "sao_paulo",
            "externalId": 126,
            "name": "São Paulo",
            "code": "SAO",
            "logo": "https://media.api-sports.io/football/teams/126.png"
      },
      {
            "key": "vasco",
            "externalId": 133,
            "name": "Vasco da Gama",
            "code": "VAS",
            "logo": "https://wsrv.nl/?url=media.api-sports.io/football/teams/133.png"
      },
      {
            "key": "vila_nova",
            "externalId": 142,
            "name": "Vila Nova",
            "code": "VIL",
            "logo": "https://media.api-sports.io/football/teams/142.png"
      },
      {
            "key": "vitoria",
            "externalId": 136,
            "name": "Vitória",
            "code": "VIT",
            "logo": "https://media.api-sports.io/football/teams/136.png"
      }
];

    const VENUE_BY_HOME: Record<string, { estadio: string; cidade: string }> = {
      "athletico_pr": {
            "estadio": "Ligga Arena",
            "cidade": "Curitiba"
      },
      "atletico_mg": {
            "estadio": "Arena MRV",
            "cidade": "Belo Horizonte"
      },
      "bahia": {
            "estadio": "Arena Fonte Nova",
            "cidade": "Salvador"
      },
      "corinthians": {
            "estadio": "Neo Química Arena",
            "cidade": "São Paulo"
      },
      "coritiba": {
            "estadio": "Estádio Couto Pereira",
            "cidade": "Curitiba"
      },
      "cruzeiro": {
            "estadio": "Mineirão",
            "cidade": "Belo Horizonte"
      },
      "flamengo": {
            "estadio": "Maracanã",
            "cidade": "Rio de Janeiro"
      },
      "fluminense": {
            "estadio": "Maracanã",
            "cidade": "Rio de Janeiro"
      },
      "fortaleza": {
            "estadio": "Arena Castelão",
            "cidade": "Fortaleza"
      },
      "gremio": {
            "estadio": "Arena do Grêmio",
            "cidade": "Porto Alegre"
      },
      "juventude": {
            "estadio": "Estádio Alfredo Jaconi",
            "cidade": "Caxias do Sul"
      },
      "mirassol": {
            "estadio": "Estádio Maião",
            "cidade": "Mirassol"
      },
      "novorizontino": {
            "estadio": "Estádio Jorge Ismael de Biasi",
            "cidade": "Novo Horizonte"
      },
      "palmeiras": {
            "estadio": "Allianz Parque",
            "cidade": "São Paulo"
      },
      "bragantino": {
            "estadio": "Estádio Cícero de Souza Marques",
            "cidade": "Bragança Paulista"
      },
      "santos": {
            "estadio": "Vila Belmiro",
            "cidade": "Santos"
      },
      "sao_paulo": {
            "estadio": "Morumbis",
            "cidade": "São Paulo"
      },
      "vasco": {
            "estadio": "São Januário",
            "cidade": "Rio de Janeiro"
      },
      "vila_nova": {
            "estadio": "Estádio Onésio Brasileiro Alvarenga",
            "cidade": "Goiânia"
      },
      "vitoria": {
            "estadio": "Barradão",
            "cidade": "Salvador"
      }
};

    const teamDbMap = new Map<string, string>();

    for (const t of TEAMS_DEF) {
      const team = await this.prisma.team.upsert({
        where: { externalId: t.externalId },
        update: {},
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

    // 3. Upsert da Classificação Inicial 2027 (20 clubes zerados — Pontos Corridos)
    let rank = 1;
    for (const t of TEAMS_DEF) {
      const teamId = teamDbMap.get(t.key)!;
      await this.prisma.standing.upsert({
        where: {
          leagueId_teamId_season: {
            leagueId: league.id,
            teamId,
            season: 2027,
          },
        },
        update: {},
        create: {
          leagueId: league.id,
          teamId,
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

    // 4. Verificar se as 380 partidas oficiais da Série A 2027 já existem
    const existingCount = await this.prisma.fixture.count({
      where: { leagueId: league.id, season: 2027 },
    });

    if (existingCount >= 380) {
      const msg = `Brasileirão Série A 2027 já possui ${existingCount} partidas cadastradas. Classificação verificada.`;
      this.logger.log(`[BRASILEIRAO-2027-SEEDER] ${msg}`);
      return { success: true, fixturesCount: existingCount, message: msg };
    }

    this.logger.log('[BRASILEIRAO-2027-SEEDER] Populando 380 jogos oficiais da Tabela Básica CBF Série A 2027...');

    // 5. Datas provisórias (1º dia de cada janela da Tabela Básica CBF — atualizáveis pela Tabela Detalhada)
    const ROUND_DATES: Record<number, string> = {
      "1": "2027-01-27T22:00:00Z",
      "2": "2027-02-03T22:00:00Z",
      "3": "2027-02-10T22:00:00Z",
      "4": "2027-02-17T22:00:00Z",
      "5": "2027-03-10T22:00:00Z",
      "6": "2027-03-13T19:00:00Z",
      "7": "2027-03-20T19:00:00Z",
      "8": "2027-03-31T22:00:00Z",
      "9": "2027-04-03T19:00:00Z",
      "10": "2027-04-10T19:00:00Z",
      "11": "2027-04-17T19:00:00Z",
      "12": "2027-04-24T19:00:00Z",
      "13": "2027-05-01T19:00:00Z",
      "14": "2027-05-08T19:00:00Z",
      "15": "2027-05-15T19:00:00Z",
      "16": "2027-05-22T19:00:00Z",
      "17": "2027-05-29T19:00:00Z",
      "18": "2027-06-05T19:00:00Z",
      "19": "2027-06-16T22:00:00Z",
      "20": "2027-07-28T22:00:00Z",
      "21": "2027-07-31T19:00:00Z",
      "22": "2027-08-04T22:00:00Z",
      "23": "2027-08-07T19:00:00Z",
      "24": "2027-08-14T19:00:00Z",
      "25": "2027-08-25T22:00:00Z",
      "26": "2027-09-01T22:00:00Z",
      "27": "2027-09-04T19:00:00Z",
      "28": "2027-09-11T19:00:00Z",
      "29": "2027-09-18T19:00:00Z",
      "30": "2027-10-06T22:00:00Z",
      "31": "2027-10-09T19:00:00Z",
      "32": "2027-10-16T19:00:00Z",
      "33": "2027-10-23T19:00:00Z",
      "34": "2027-10-27T22:00:00Z",
      "35": "2027-11-03T22:00:00Z",
      "36": "2027-11-20T19:00:00Z",
      "37": "2027-11-27T19:00:00Z",
      "38": "2027-12-01T22:00:00Z"
};

    // 190 confrontos oficiais do Turno (Rodadas 1..19); Returno (20..38) é espelho exato com mando invertido
    const TURNO_MATCHES: Array<[number, string, string]> = [
      // 1ª Rodada
      [1, 'fluminense', 'mirassol'],
      [1, 'vasco', 'corinthians'],
      [1, 'palmeiras', 'fortaleza'],
      [1, 'sao_paulo', 'bahia'],
      [1, 'novorizontino', 'coritiba'],
      [1, 'atletico_mg', 'juventude'],
      [1, 'gremio', 'bragantino'],
      [1, 'athletico_pr', 'santos'],
      [1, 'vitoria', 'cruzeiro'],
      [1, 'vila_nova', 'flamengo'],
      // 2ª Rodada
      [2, 'flamengo', 'athletico_pr'],
      [2, 'bragantino', 'vitoria'],
      [2, 'corinthians', 'fluminense'],
      [2, 'santos', 'atletico_mg'],
      [2, 'mirassol', 'gremio'],
      [2, 'cruzeiro', 'palmeiras'],
      [2, 'juventude', 'sao_paulo'],
      [2, 'coritiba', 'vasco'],
      [2, 'bahia', 'novorizontino'],
      [2, 'fortaleza', 'vila_nova'],
      // 3ª Rodada
      [3, 'fluminense', 'bahia'],
      [3, 'bragantino', 'mirassol'],
      [3, 'palmeiras', 'vasco'],
      [3, 'sao_paulo', 'cruzeiro'],
      [3, 'novorizontino', 'santos'],
      [3, 'atletico_mg', 'corinthians'],
      [3, 'gremio', 'flamengo'],
      [3, 'athletico_pr', 'juventude'],
      [3, 'vitoria', 'vila_nova'],
      [3, 'fortaleza', 'coritiba'],
      // 4ª Rodada
      [4, 'flamengo', 'fortaleza'],
      [4, 'vasco', 'novorizontino'],
      [4, 'corinthians', 'bragantino'],
      [4, 'santos', 'vitoria'],
      [4, 'mirassol', 'sao_paulo'],
      [4, 'cruzeiro', 'fluminense'],
      [4, 'juventude', 'palmeiras'],
      [4, 'coritiba', 'gremio'],
      [4, 'bahia', 'atletico_mg'],
      [4, 'vila_nova', 'athletico_pr'],
      // 5ª Rodada
      [5, 'fluminense', 'gremio'],
      [5, 'vasco', 'flamengo'],
      [5, 'palmeiras', 'mirassol'],
      [5, 'sao_paulo', 'corinthians'],
      [5, 'novorizontino', 'bragantino'],
      [5, 'atletico_mg', 'cruzeiro'],
      [5, 'juventude', 'vila_nova'],
      [5, 'athletico_pr', 'coritiba'],
      [5, 'bahia', 'vitoria'],
      [5, 'fortaleza', 'santos'],
      // 6ª Rodada
      [6, 'flamengo', 'juventude'],
      [6, 'bragantino', 'coritiba'],
      [6, 'corinthians', 'novorizontino'],
      [6, 'santos', 'palmeiras'],
      [6, 'mirassol', 'fortaleza'],
      [6, 'cruzeiro', 'bahia'],
      [6, 'gremio', 'atletico_mg'],
      [6, 'athletico_pr', 'fluminense'],
      [6, 'vitoria', 'sao_paulo'],
      [6, 'vila_nova', 'vasco'],
      // 7ª Rodada
      [7, 'fluminense', 'vila_nova'],
      [7, 'vasco', 'athletico_pr'],
      [7, 'palmeiras', 'flamengo'],
      [7, 'sao_paulo', 'gremio'],
      [7, 'novorizontino', 'vitoria'],
      [7, 'atletico_mg', 'bragantino'],
      [7, 'juventude', 'cruzeiro'],
      [7, 'coritiba', 'mirassol'],
      [7, 'bahia', 'santos'],
      [7, 'fortaleza', 'corinthians'],
      // 8ª Rodada
      [8, 'fluminense', 'atletico_mg'],
      [8, 'bragantino', 'sao_paulo'],
      [8, 'corinthians', 'coritiba'],
      [8, 'santos', 'flamengo'],
      [8, 'mirassol', 'bahia'],
      [8, 'cruzeiro', 'vasco'],
      [8, 'gremio', 'fortaleza'],
      [8, 'athletico_pr', 'novorizontino'],
      [8, 'vitoria', 'juventude'],
      [8, 'vila_nova', 'palmeiras'],
      // 9ª Rodada
      [9, 'flamengo', 'cruzeiro'],
      [9, 'vasco', 'gremio'],
      [9, 'palmeiras', 'athletico_pr'],
      [9, 'santos', 'sao_paulo'],
      [9, 'novorizontino', 'mirassol'],
      [9, 'atletico_mg', 'vitoria'],
      [9, 'juventude', 'fluminense'],
      [9, 'coritiba', 'vila_nova'],
      [9, 'bahia', 'corinthians'],
      [9, 'fortaleza', 'bragantino'],
      // 10ª Rodada
      [10, 'fluminense', 'flamengo'],
      [10, 'bragantino', 'juventude'],
      [10, 'palmeiras', 'corinthians'],
      [10, 'sao_paulo', 'novorizontino'],
      [10, 'mirassol', 'cruzeiro'],
      [10, 'atletico_mg', 'coritiba'],
      [10, 'gremio', 'santos'],
      [10, 'athletico_pr', 'fortaleza'],
      [10, 'vitoria', 'vasco'],
      [10, 'vila_nova', 'bahia'],
      // 11ª Rodada
      [11, 'flamengo', 'vitoria'],
      [11, 'vasco', 'atletico_mg'],
      [11, 'corinthians', 'vila_nova'],
      [11, 'santos', 'mirassol'],
      [11, 'novorizontino', 'palmeiras'],
      [11, 'cruzeiro', 'athletico_pr'],
      [11, 'juventude', 'gremio'],
      [11, 'coritiba', 'sao_paulo'],
      [11, 'bahia', 'bragantino'],
      [11, 'fortaleza', 'fluminense'],
      // 12ª Rodada
      [12, 'fluminense', 'santos'],
      [12, 'bragantino', 'cruzeiro'],
      [12, 'corinthians', 'juventude'],
      [12, 'sao_paulo', 'vasco'],
      [12, 'mirassol', 'flamengo'],
      [12, 'atletico_mg', 'vila_nova'],
      [12, 'gremio', 'athletico_pr'],
      [12, 'coritiba', 'bahia'],
      [12, 'vitoria', 'palmeiras'],
      [12, 'fortaleza', 'novorizontino'],
      // 13ª Rodada
      [13, 'flamengo', 'corinthians'],
      [13, 'vasco', 'bragantino'],
      [13, 'palmeiras', 'atletico_mg'],
      [13, 'santos', 'coritiba'],
      [13, 'novorizontino', 'fluminense'],
      [13, 'cruzeiro', 'gremio'],
      [13, 'juventude', 'mirassol'],
      [13, 'athletico_pr', 'vitoria'],
      [13, 'bahia', 'fortaleza'],
      [13, 'vila_nova', 'sao_paulo'],
      // 14ª Rodada
      [14, 'fluminense', 'vasco'],
      [14, 'bragantino', 'palmeiras'],
      [14, 'corinthians', 'santos'],
      [14, 'sao_paulo', 'athletico_pr'],
      [14, 'novorizontino', 'vila_nova'],
      [14, 'atletico_mg', 'mirassol'],
      [14, 'gremio', 'vitoria'],
      [14, 'coritiba', 'cruzeiro'],
      [14, 'bahia', 'flamengo'],
      [14, 'fortaleza', 'juventude'],
      // 15ª Rodada
      [15, 'flamengo', 'novorizontino'],
      [15, 'vasco', 'bahia'],
      [15, 'palmeiras', 'sao_paulo'],
      [15, 'santos', 'bragantino'],
      [15, 'mirassol', 'corinthians'],
      [15, 'cruzeiro', 'fortaleza'],
      [15, 'juventude', 'coritiba'],
      [15, 'athletico_pr', 'atletico_mg'],
      [15, 'vitoria', 'fluminense'],
      [15, 'vila_nova', 'gremio'],
      // 16ª Rodada
      [16, 'fluminense', 'palmeiras'],
      [16, 'bragantino', 'vila_nova'],
      [16, 'corinthians', 'cruzeiro'],
      [16, 'santos', 'juventude'],
      [16, 'mirassol', 'vasco'],
      [16, 'atletico_mg', 'sao_paulo'],
      [16, 'gremio', 'novorizontino'],
      [16, 'coritiba', 'flamengo'],
      [16, 'bahia', 'athletico_pr'],
      [16, 'fortaleza', 'vitoria'],
      // 17ª Rodada
      [17, 'flamengo', 'bragantino'],
      [17, 'vasco', 'fortaleza'],
      [17, 'palmeiras', 'gremio'],
      [17, 'sao_paulo', 'fluminense'],
      [17, 'novorizontino', 'atletico_mg'],
      [17, 'cruzeiro', 'santos'],
      [17, 'juventude', 'bahia'],
      [17, 'athletico_pr', 'corinthians'],
      [17, 'vitoria', 'coritiba'],
      [17, 'vila_nova', 'mirassol'],
      // 18ª Rodada
      [18, 'flamengo', 'sao_paulo'],
      [18, 'bragantino', 'fluminense'],
      [18, 'corinthians', 'vitoria'],
      [18, 'santos', 'vila_nova'],
      [18, 'mirassol', 'athletico_pr'],
      [18, 'cruzeiro', 'novorizontino'],
      [18, 'juventude', 'vasco'],
      [18, 'coritiba', 'palmeiras'],
      [18, 'bahia', 'gremio'],
      [18, 'fortaleza', 'atletico_mg'],
      // 19ª Rodada
      [19, 'fluminense', 'coritiba'],
      [19, 'vasco', 'santos'],
      [19, 'palmeiras', 'bahia'],
      [19, 'sao_paulo', 'fortaleza'],
      [19, 'novorizontino', 'juventude'],
      [19, 'atletico_mg', 'flamengo'],
      [19, 'gremio', 'corinthians'],
      [19, 'athletico_pr', 'bragantino'],
      [19, 'vitoria', 'mirassol'],
      [19, 'vila_nova', 'cruzeiro'],
    ];

    const schedule: Array<{ ref: number; roundNum: number; home: string; away: string }> = [];
    let ref = 1;
    for (const [roundNum, home, away] of TURNO_MATCHES) {
      schedule.push({ ref: ref++, roundNum, home, away });
    }
    for (const [roundNum, home, away] of TURNO_MATCHES) {
      schedule.push({ ref: ref++, roundNum: roundNum + 19, home: away, away: home });
    }

    let insertedFixtures = 0;
    for (const m of schedule) {
      const extId = 2027071000 + m.ref;
      const homeTeamId = teamDbMap.get(m.home);
      const awayTeamId = teamDbMap.get(m.away);
      const venue = VENUE_BY_HOME[m.home] || { estadio: 'A definir', cidade: 'Brasil' };
      const matchDate = new Date(ROUND_DATES[m.roundNum]);
      const roundLabel = `Regular Season - ${m.roundNum}`;

      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(`[BRASILEIRAO-2027-SEEDER] Time não encontrado para jogo ${m.ref}: ${m.home} x ${m.away}`);
        continue;
      }

      await this.prisma.fixture.upsert({
        where: { externalId: extId },
        update: {
          date: matchDate,
          round: roundLabel,
          venueName: venue.estadio,
          venueCity: venue.cidade,
        },
        create: {
          externalId: extId,
          leagueId: league.id,
          season: 2027,
          date: matchDate,
          round: roundLabel,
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

    const successMsg = `Povoamento concluído: ${insertedFixtures} partidas e 20 clubes registrados para o Brasileirão Série A 2027.`;
    this.logger.log(`[BRASILEIRAO-2027-SEEDER] ${successMsg}`);
    return { success: true, fixturesCount: insertedFixtures, message: successMsg };
  }
}
