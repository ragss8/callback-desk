import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (!(error instanceof HttpException)) {
      this.logger.error(error);
      response
        .status(500)
        .json({ code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong' });
      return;
    }

    const status = error.getStatus();
    const body = error.getResponse() as { code?: string; message?: string | string[] };
    response.status(status).json({
      code: body.code ?? HttpStatus[status],
      message: [body.message ?? error.message].flat().join(', '),
    });
  }
}
