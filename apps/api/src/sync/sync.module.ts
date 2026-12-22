import { Module } from '@nestjs/common';
import { SyncService } from './sync.service';
import { SyncController } from './sync.controller';
import { ApiFootballModule } from '../integrations/api-football/api-football.module';
import { PrismaModule } from '../prisma/prisma.module';

import { SyncJobsService } from './sync-jobs.service';
import { SyncContentService } from './sync-content.service';
import { Cearense2027SeederService } from './cearense-2027-seeder.service';
import { Baiano2027SeederService } from './baiano-2027-seeder.service';
import { Sulmatogrossense2027SeederService } from './sulmatogrossense-2027-seeder.service';
import { Tocantinense2027SeederService } from './tocantinense-2027-seeder.service';
import { Amapaense2027SeederService } from './amapaense-2027-seeder.service';
import { Amazonense2027SeederService } from './amazonense-2027-seeder.service';
import { Brasiliense2027SeederService } from './brasiliense-2027-seeder.service';
import { Mineiro2027SeederService } from './mineiro-2027-seeder.service';
import { Capixaba2027SeederService } from './capixaba-2027-seeder.service';
import { Rondoniense2027SeederService } from './rondoniense-2027-seeder.service';
import { Piauiense2027SeederService } from './piauiense-2027-seeder.service';
import { Goiano2027SeederService } from './goiano-2027-seeder.service';
import { Paranaense2027SeederService } from './paranaense-2027-seeder.service';
import { Paraense2027SeederService } from './paraense-2027-seeder.service';
import { Matogrossense2027SeederService } from './matogrossense-2027-seeder.service';
import { Acreano2027SeederService } from './acreano-2027-seeder.service';
import { Potiguar2027SeederService } from './potiguar-2027-seeder.service';
import { Catarinense2027SeederService } from './catarinense-2027-seeder.service';
import { Maranhense2027SeederService } from './maranhense-2027-seeder.service';
import { Carioca2027SeederService } from './carioca-2027-seeder.service';
import { Paulista2027SeederService } from './paulista-2027-seeder.service';
import { Sergipano2027SeederService } from './sergipano-2027-seeder.service';
import { Roraimense2027SeederService } from './roraimense-2027-seeder.service';
import { Gaucho2027SeederService } from './gaucho-2027-seeder.service';
import { Alagoano2027SeederService } from './alagoano-2027-seeder.service';
import { Paraibano2027SeederService } from './paraibano-2027-seeder.service';
import { Brasileirao2027SeederService } from './brasileirao-2027-seeder.service';
import { CompetitionsModule } from '../competitions/competitions.module';
import { NewsModule } from '../news/news.module';
import { VideosModule } from '../videos/videos.module';
import { FixturesModule } from '../fixtures/fixtures.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LineupsModule } from '../lineups/lineups.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [PrismaModule, ApiFootballModule, CompetitionsModule, NewsModule, VideosModule, FixturesModule, NotificationsModule, LineupsModule, RedisModule],
  controllers: [SyncController],
  providers: [SyncService, SyncJobsService, SyncContentService, Cearense2027SeederService, Baiano2027SeederService, Sulmatogrossense2027SeederService, Tocantinense2027SeederService, Amapaense2027SeederService, Amazonense2027SeederService, Brasiliense2027SeederService, Mineiro2027SeederService, Capixaba2027SeederService, Rondoniense2027SeederService, Piauiense2027SeederService, Goiano2027SeederService, Paranaense2027SeederService, Paraense2027SeederService, Matogrossense2027SeederService, Acreano2027SeederService, Potiguar2027SeederService, Catarinense2027SeederService, Maranhense2027SeederService, Carioca2027SeederService, Paulista2027SeederService, Sergipano2027SeederService, Roraimense2027SeederService, Gaucho2027SeederService, Alagoano2027SeederService, Paraibano2027SeederService, Brasileirao2027SeederService],
  exports: [SyncService, Cearense2027SeederService, Baiano2027SeederService, Sulmatogrossense2027SeederService, Tocantinense2027SeederService, Amapaense2027SeederService, Amazonense2027SeederService, Brasiliense2027SeederService, Mineiro2027SeederService, Capixaba2027SeederService, Rondoniense2027SeederService, Piauiense2027SeederService, Goiano2027SeederService, Paranaense2027SeederService, Paraense2027SeederService, Matogrossense2027SeederService, Acreano2027SeederService, Potiguar2027SeederService, Catarinense2027SeederService, Maranhense2027SeederService, Carioca2027SeederService, Paulista2027SeederService, Sergipano2027SeederService, Roraimense2027SeederService, Gaucho2027SeederService, Alagoano2027SeederService, Paraibano2027SeederService, Brasileirao2027SeederService],
})
export class SyncModule {}


