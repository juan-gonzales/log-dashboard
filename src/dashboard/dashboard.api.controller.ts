import { Controller, Get, Query } from '@nestjs/common';
import { QueryService, QueryFilters, TimeRange } from './query.service';

function parseDuration(str: string): number {
  const m = str.match(/^(\d+)([smh])$/);
  if (!m) return 0;
  const n = Number(m[1]);
  const unit = m[2];
  return unit === 'h' ? n * 3600000 : unit === 'm' ? n * 60000 : n * 1000;
}

@Controller('dash/api')
export class DashboardApiController {
  constructor(private readonly queries: QueryService) {}

  private parseRange(q: any): TimeRange {
    const to = q.to ? new Date(q.to) : new Date();
    const win = parseDuration(process.env.DEFAULT_WINDOW || '5m');
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - win);
    return { from, to };
  }

  private parseFilters(q: any): QueryFilters {
    const { action, url_service, client, code } = q;
    return { action, url_service, client, code };
  }

  @Get('summary')
  async summary(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const lastMinute = { from: new Date(range.to.getTime() - 60000), to: range.to };
    const [tpsSeries, errSeries, latSeries] = await Promise.all([
      this.queries.tpsPerSecond(lastMinute, filters),
      this.queries.errorRatePerSecond(lastMinute, filters),
      this.queries.latencySeries(lastMinute, filters),
    ]);
    const tps = tpsSeries.length ? tpsSeries[tpsSeries.length - 1].tps : 0;
    const requestsLastMinute = tpsSeries.reduce((a, b) => a + Number(b.tps), 0);
    const errorRateLastMinute = errSeries.length
      ? errSeries[errSeries.length - 1].error_rate
      : 0;
    const p95LastMinute = latSeries.length ? latSeries[latSeries.length - 1].p95 : 0;
    const slo = Number(process.env.SLO_P95_MS || '0');
    const sloCompliancePct = p95LastMinute <= slo ? 100 : 0;
    const errorBudgetBurnPct = errorRateLastMinute;
    return {
      tps: Number(tps),
      requestsLastMinute: Number(requestsLastMinute),
      errorRateLastMinute: Number(errorRateLastMinute),
      p95LastMinute: Number(p95LastMinute),
      sloCompliancePct,
      errorBudgetBurnPct,
    };
  }

  @Get('series/tps')
  async tpsSeries(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const points = await this.queries.tpsPerSecond(range, filters);
    return { points: points.map((p) => ({ ts: p.ts, value: Number(p.tps) })) };
  }

  @Get('series/error-rate')
  async errorRate(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const points = await this.queries.errorRatePerSecond(range, filters);
    return { points: points.map((p) => ({ ts: p.ts, value: Number(p.error_rate) })) };
  }

  @Get('series/latency')
  async latency(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const points = await this.queries.latencySeries(range, filters);
    return {
      p50: points.map((p) => ({ ts: p.ts, v: Number(p.p50) })),
      p95: points.map((p) => ({ ts: p.ts, v: Number(p.p95) })),
      p99: points.map((p) => ({ ts: p.ts, v: Number(p.p99) })),
    };
  }

  @Get('heatmap/p95')
  async heatmapP95(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const buckets = await this.queries.latencyHeatmapByAction(range, filters);
    return { buckets };
  }

  @Get('errors/heatmap')
  async heatmapErrors(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const buckets = await this.queries.errorHeatmapByAction(range, filters);
    return { buckets };
  }

  @Get('pareto/p99')
  async pareto(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    return this.queries.paretoP99(range, filters);
  }

  @Get('outliers')
  async outliers(@Query() q: any) {
    const range = this.parseRange(q);
    const filters = this.parseFilters(q);
    const limit = Number(process.env.TOP_OUTLIERS_LIMIT || '50');
    return this.queries.topOutliers(range, limit, filters);
  }
}
