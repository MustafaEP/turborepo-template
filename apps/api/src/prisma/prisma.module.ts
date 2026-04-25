import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Global module exposing PrismaService to the entire application.
 *
 * Declared as @Global() so feature modules (products, orders, etc.)
 * can inject PrismaService without explicitly importing PrismaModule.
 *
 * PrismaService opens the database connection on onModuleInit and
 * closes it on onModuleDestroy.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}