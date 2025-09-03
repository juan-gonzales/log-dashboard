import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as nunjucks from 'nunjucks';
import helmet from 'helmet';
import compression from 'compression';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(helmet());
  app.use(compression());
  app.useStaticAssets(join(__dirname, '..', 'public'));
  app.setBaseViewsDir(join(__dirname, '..', 'views'));
  app.setViewEngine('njk');
  nunjucks.configure(app.getHttpAdapter().getInstance().get('views'), {
    autoescape: true,
    express: app.getHttpAdapter().getInstance(),
  });
  const port = process.env.PORT || 3000;
  await app.listen(port);
}
bootstrap();
