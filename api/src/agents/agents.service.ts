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

  // Picks a free agent for the given language with the fewest open callbacks.
  async pickFree(language: string, tx: Prisma.TransactionClient) {
    const where = { language, isActive: true };
    const agents = await this.findAll(where, tx);
    if (agents.every((agent) => agent.openCount >= agent.maxOpen)) return undefined;

    // No change, only a lock: assigns for a language queue here. Always count again after it.
    await tx.agent.update({
      where: { id: agents[0].id },
      data: { maxOpen: { increment: 0 } },
    });

    const latest = await this.findAll(where, tx);
    return latest
      .filter((agent) => agent.openCount < agent.maxOpen)
      .sort((a, b) => a.openCount - b.openCount || a.id - b.id)
      .at(0);
  }
}
