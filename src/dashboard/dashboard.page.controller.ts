import { Controller, Get, Render } from '@nestjs/common';

@Controller('dash')
export class DashboardPageController {
  @Get()
  @Render('dash.njk')
  page() {
    const defaults = {
      window: process.env.DEFAULT_WINDOW,
      bucket: process.env.DEFAULT_BUCKET,
      slo: Number(process.env.SLO_P95_MS || '0'),
    };
    return { defaults: JSON.stringify(defaults) };
  }
}
