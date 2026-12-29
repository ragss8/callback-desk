import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class AgentsService {
  constructor(private readonly prisma: DatabaseService) {}

  async findAll(where?: Prisma.AgentWhereInput, tx: Prisma.TransactionClient = this.prisma) {
    const agents = await tx.agent.findMany({
      where,
      include: { _count: { select: { callbacks: { where: { status: 'ASSIGNED' } } } } },
      orderBy: { id: 'asc' },
    });
    return agents.map(({ _count, ...agent }) => ({ ...agent, openCount: _count.callbacks }));
  }
}
