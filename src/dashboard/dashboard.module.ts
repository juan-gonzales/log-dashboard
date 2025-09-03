import { Module } from '@nestjs/common';
import { DashboardPageController } from './dashboard.page.controller';
import { DashboardApiController } from './dashboard.api.controller';
import { DashboardStreamController } from './dashboard.stream.controller';
import { QueryService } from './query.service';
import { AggregationService } from './aggregation.service';

@Module({
  controllers: [
    DashboardPageController,
    DashboardApiController,
    DashboardStreamController,
  ],
  providers: [QueryService, AggregationService],
})
export class DashboardModule {}
