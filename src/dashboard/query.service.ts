import { Injectable } from '@nestjs/common';
import { PgService } from '../common/pg/pg.service';

export interface TimeRange {
  from: Date;
  to: Date;
}

export interface QueryFilters {
  action?: string;
  url_service?: string;
  client?: string;
  code?: string;
}

@Injectable()
export class QueryService {
  constructor(private readonly pg: PgService) {}

  private buildFilters(filters: QueryFilters, offset = 3) {
    const clauses: string[] = [];
    const values: any[] = [];
    if (filters.action) {
      values.push(filters.action);
      clauses.push(`"action" = $${offset + values.length - 1}`);
    }
    if (filters.url_service) {
      values.push(filters.url_service);
      clauses.push(`url_service = $${offset + values.length - 1}`);
    }
    if (filters.client) {
      values.push(filters.client);
      clauses.push(`client = $${offset + values.length - 1}`);
    }
    if (filters.code) {
      values.push(filters.code);
      clauses.push(`code = $${offset + values.length - 1}`);
    }
    const clause = clauses.length ? ' AND ' + clauses.join(' AND ') : '';
    return { clause, values };
  }

  async tpsPerSecond(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      "SELECT date_trunc('second', fecha) AS ts, COUNT(*) AS tps FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      ' GROUP BY ts ORDER BY ts';
    return this.pg.query<{ ts: string; tps: number }>({
      name: 'tps_per_second',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async errorRatePerSecond(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      "WITH agg AS (SELECT date_trunc('second', fecha) AS ts, COUNT(*) AS total, SUM((NULLIF(code,'')::int >= 400)::int) AS errs FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      " GROUP BY ts) SELECT ts, CASE WHEN total=0 THEN 0 ELSE (errs::float/total)*100 END AS error_rate FROM agg ORDER BY ts";
    return this.pg.query<{ ts: string; error_rate: number }>({
      name: 'error_rate_per_second',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async latencySeries(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      "SELECT ts, percentile_disc(0.50) WITHIN GROUP (ORDER BY dur_ms) AS p50, percentile_disc(0.95) WITHIN GROUP (ORDER BY dur_ms) AS p95, percentile_disc(0.99) WITHIN GROUP (ORDER BY dur_ms) AS p99 FROM (SELECT date_trunc('second', fecha) AS ts, NULLIF(duration,'')::int AS dur_ms FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      " AND duration ~ '^[0-9]+$') s GROUP BY ts ORDER BY ts";
    return this.pg.query<{
      ts: string;
      p50: number;
      p95: number;
      p99: number;
    }>({
      name: 'latency_series',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async latencyHeatmapByAction(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      "SELECT ts, \"action\" AS key, percentile_disc(0.95) WITHIN GROUP (ORDER BY dur_ms) AS p95 FROM (SELECT date_trunc('second', fecha) AS ts, \"action\", NULLIF(duration,'')::int AS dur_ms FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      " AND duration ~ '^[0-9]+$') s GROUP BY ts, key ORDER BY ts, key";
    return this.pg.query<{ ts: string; key: string; p95: number }>({
      name: 'latency_heatmap_action',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async errorHeatmapByAction(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      "SELECT ts, \"action\" AS key, SUM(is_error)::int AS errors FROM (SELECT date_trunc('second', fecha) AS ts, \"action\", (NULLIF(code,'')::int >= 400) AS is_error FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      ') s GROUP BY ts, key ORDER BY ts, key';
    return this.pg.query<{ ts: string; key: string; errors: number }>({
      name: 'errors_heatmap_action',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async paretoP99(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      "WITH base AS (SELECT \"action\", NULLIF(duration,'')::int AS dur_ms FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      " AND duration ~ '^[0-9]+$'), p99s AS (SELECT \"action\", percentile_disc(0.99) WITHIN GROUP (ORDER BY dur_ms) AS p99, COUNT(*) AS n FROM base GROUP BY \"action\") SELECT \"action\" AS key, p99, n, (p99 * n)::bigint AS contribution FROM p99s ORDER BY contribution DESC LIMIT 20";
    return this.pg.query<{ key: string; p99: number; n: number; contribution: number }>({
      name: 'pareto_p99',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async topOutliers(range: TimeRange, limit: number, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters, 4);
    const text =
      "SELECT id_transaccion, \"action\", url_service, client, NULLIF(duration,'')::int AS duration, NULLIF(code,'')::int AS code, fecha FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2" +
      clause +
      " AND duration ~ '^[0-9]+$' ORDER BY NULLIF(duration,'')::int DESC LIMIT $3";
    return this.pg.query<{
      id_transaccion: string;
      action: string;
      url_service: string;
      client: string;
      duration: number;
      code: number;
      fecha: string;
    }>({
      name: 'top_outliers',
      text,
      values: [range.from, range.to, limit, ...values],
    });
  }

  async donutShareByAction(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      'SELECT "action", COUNT(*) AS c FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2' +
      clause +
      ' GROUP BY "action" ORDER BY c DESC LIMIT 10';
    return this.pg.query<{ action: string; c: string }>({
      name: 'donut_action',
      text,
      values: [range.from, range.to, ...values],
    });
  }

  async donutErrorsByFamily(range: TimeRange, filters: QueryFilters = {}) {
    const { clause, values } = this.buildFilters(filters);
    const text =
      'SELECT ((NULLIF(code,\'\')::int)/100)*100 AS status_family, COUNT(*) AS c FROM mel2.logeventos WHERE fecha BETWEEN $1 AND $2' +
      clause +
      ' GROUP BY status_family ORDER BY status_family';
    return this.pg.query<{ status_family: number; c: string }>({
      name: 'donut_status_family',
      text,
      values: [range.from, range.to, ...values],
    });
  }
}
