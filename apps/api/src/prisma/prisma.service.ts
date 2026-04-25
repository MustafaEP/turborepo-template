import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { ConfigService } from '@nestjs/config';

/**
 * Wraps PrismaClient for use in NestJS dependency injection.
 *
 * Prisma 7 requires a driver adapter (PrismaPg) to be passed at
 * construction. The adapter uses the node-postgres driver under
 * the hood and reads the connection string from DATABASE_URL.
 *
 * Lifecycle hooks ensure the database connection opens on app
 * startup and closes cleanly on shutdown. Requires
 * app.enableShutdownHooks() in main.ts for onModuleDestroy to fire.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(configService: ConfigService) {
    const connectionString = configService.get<string>('DATABASE_URL');
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not set');
    }

    const adapter = new PrismaPg({ connectionString });
    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Prisma connected to database');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Prisma disconnected from database');
  }
}