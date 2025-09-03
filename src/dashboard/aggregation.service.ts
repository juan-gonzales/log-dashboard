import { Injectable, OnModuleInit } from '@nestjs/common';
import { Subject, interval } from 'rxjs';
import { QueryService, TimeRange } from './query.service';

interface Metrics {
  tps: number;
  error_rate: number;
  p95: number;
}

@Injectable()
export class AggregationService implements OnModuleInit {
  private buffer = new Map<number, Metrics>();
  private lastTs?: Date;
  private stream$ = new Subject<any>();

  constructor(private readonly queries: QueryService) {}

  onModuleInit() {
    const tick = Number(process.env.SSE_INTERVAL_MS || '1000');
    interval(tick).subscribe(() => {
      void this.refresh();
    });
  }

  private async refresh() {
    const to = new Date();
    const from = this.lastTs
      ? new Date(this.lastTs.getTime() + 1000)
      : new Date(to.getTime() - 60000);
    const range: TimeRange = { from, to };
    const [tps, err, lat] = await Promise.all([
      this.queries.tpsPerSecond(range),
      this.queries.errorRatePerSecond(range),
      this.queries.latencySeries(range),
    ]);
    tps.forEach((p) => {
      const ts = new Date(p.ts).getTime();
      const existing = this.buffer.get(ts) || { tps: 0, error_rate: 0, p95: 0 };
      existing.tps = Number(p.tps);
      this.buffer.set(ts, existing);
    });
    err.forEach((p) => {
      const ts = new Date(p.ts).getTime();
      const existing = this.buffer.get(ts) || { tps: 0, error_rate: 0, p95: 0 };
      existing.error_rate = Number(p.error_rate);
      this.buffer.set(ts, existing);
    });
    lat.forEach((p) => {
      const ts = new Date(p.ts).getTime();
      const existing = this.buffer.get(ts) || { tps: 0, error_rate: 0, p95: 0 };
      existing.p95 = Number(p.p95);
      this.buffer.set(ts, existing);
    });
    this.lastTs = to;
    const limit = to.getTime() - 60 * 60 * 1000;
    for (const ts of Array.from(this.buffer.keys())) {
      if (ts < limit) this.buffer.delete(ts);
    }
    const latest = this.buffer.get(Math.max(...Array.from(this.buffer.keys())));
    if (latest) {
      const slo = Number(process.env.SLO_P95_MS || '0');
      const sloCompliancePct = latest.p95 <= slo ? 100 : 0;
      this.stream$.next({
        tps: latest.tps,
        errorRate: latest.error_rate,
        p95: latest.p95,
        sloCompliancePct,
      });
    }
  }

  stream() {
    return this.stream$.asObservable();
  }
}
