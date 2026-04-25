import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService, type HealthStatus } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: jest.Mocked<Pick<AppService, 'getHealth'>>;

  beforeEach(async () => {
    appService = {
      getHealth: jest.fn(),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: appService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('returns health status from AppService', async () => {
      const expected: HealthStatus = {
        status: 'ok',
        db: 'ok',
        healthChecks: 42,
      };
      appService.getHealth.mockResolvedValue(expected);

      const result = await appController.getHealth();

      expect(result).toEqual(expected);
      expect(appService.getHealth).toHaveBeenCalledTimes(1);
    });
  });
});