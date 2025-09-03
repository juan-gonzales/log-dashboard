import { Module } from '@nestjs/common';
import { DashboardModule } from './dashboard/dashboard.module';
import { PgModule } from './common/pg/pg.module';

@Module({
  imports: [PgModule, DashboardModule],
})
export class AppModule {}
