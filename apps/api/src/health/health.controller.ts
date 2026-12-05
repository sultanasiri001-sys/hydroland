import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Controller('health')
export class HealthController {
  private readinessProbe?: Promise<void>;

  constructor(private readonly db: DatabaseService) {}

  @Get()
  getHealth() {
    return {
      service: 'hydroland-api',
      status: 'ok',
      version: '0.1.0',
      commit: process.env.RENDER_GIT_COMMIT || 'local',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async getReadiness() {
    try {
      await this.checkDatabaseReadiness();
      return {
        service: 'hydroland-api',
        status: 'ready',
        database: 'ok',
        commit: process.env.RENDER_GIT_COMMIT || 'local',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        service: 'hydroland-api',
        status: 'not_ready',
        database: 'unavailable',
        commit: process.env.RENDER_GIT_COMMIT || 'local',
        timestamp: new Date().toISOString(),
      });
    }
  }

  private checkDatabaseReadiness(): Promise<void> {
    if (this.readinessProbe) return this.readinessProbe;

    // Stay below Render's five-second HTTP health-check deadline. Share one
    // query between concurrent probes, including after a timeout: a deadline
    // does not cancel Prisma's query, so retrying it here could exhaust the pool.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const query = Promise.resolve().then(async () => {
      await this.db.$queryRaw`SELECT 1`;
    });
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Database readiness timed out')), 4_000);
    });
    const probe = Promise.race([query, deadline]);
    this.readinessProbe = probe;

    const release = () => {
      clearTimeout(timer);
      if (this.readinessProbe === probe) this.readinessProbe = undefined;
    };
    // Both outcomes are handled even if the HTTP deadline already expired.
    // A later request may start a fresh query only after this one has settled.
    void query.then(release, release);
    return probe;
  }
}
