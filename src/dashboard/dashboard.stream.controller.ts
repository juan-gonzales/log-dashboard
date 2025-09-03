import { Controller, Sse } from '@nestjs/common';
import { map } from 'rxjs/operators';
import { AggregationService } from './aggregation.service';

@Controller('dash')
export class DashboardStreamController {
  constructor(private readonly agg: AggregationService) {}

  @Sse('stream')
  stream() {
    return this.agg.stream().pipe(map((data) => ({ data })));
  }
}
