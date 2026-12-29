import 'dotenv/config';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { findManyAndCountExtension } from './prisma.extension.js';

@Injectable()
export class DatabaseService extends PrismaClient implements OnModuleDestroy {
  readonly extendedClient = this.$extends(findManyAndCountExtension);

  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
      transactionOptions: { maxWait: 15_000, timeout: 15_000 },
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
