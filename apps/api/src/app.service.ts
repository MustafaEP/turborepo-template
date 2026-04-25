import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';


export interface HealthStatus {
  status: 'ok' | 'degraded';
  db: 'ok' | 'down';
  healthChecks: number;
}

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getHealth(): Promise<HealthStatus> {
    try {
      // Write + read round-trip to verify database is fully operational
      await this.prisma.healthCheck.create({ data: {}});
      const healthChecks = await this.prisma.healthCheck.count();

      return {
        status: 'ok',
        db: 'ok',
        healthChecks,
      };
    } catch (error) {
      this.logger.error('Health check database query failed', error);
      return {
        status: 'degraded',
        db: 'down',
        healthChecks: 0,
      };
    }
  }
}
