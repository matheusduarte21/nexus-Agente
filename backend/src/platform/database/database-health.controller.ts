import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import { Public } from '../../modules/auth';

@Controller('health')
export class DatabaseHealthController {
  constructor(private readonly database: DatabaseService) {}

  @Public()
  @Get('ready')
  @Header('Cache-Control', 'no-store')
  public async readiness(): Promise<{ status: 'ok' }> {
    const ready = await this.database.isReady();

    if (!ready) {
      throw new ServiceUnavailableException();
    }

    return {
      status: 'ok',
    };
  }
}
