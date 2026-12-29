import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AgentsModule } from './agents/agents.module.js';
import { CallbacksModule } from './callbacks/callbacks.module.js';
import { ErrorFilter } from './common/filters/error.filter.js';
import { DatabaseModule } from './database/database.module.js';

@Module({
  imports: [DatabaseModule, AgentsModule, CallbacksModule],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ transform: true }),
    },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
