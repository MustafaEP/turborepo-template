import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import type { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Listen to SIGTERM/SIGINT and call onModuleDestroy on providers
  // (e.g. PrismaService disconnects from the database cleanly)
  app.enableShutdownHooks();

  const port = process.env.PORT || 3333;
  await app.listen(port);
  console.log(`API is running on http://localhost:${port}`);
}

void bootstrap();
