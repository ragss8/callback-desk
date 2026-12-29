import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AgentsService } from '../agents/agents.service.js';
import { DatabaseService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { CreateCallbackDto } from './dto/create-callback.dto.js';
import { ListCallbacksDto } from './dto/list-callbacks.dto.js';

const callbackSelect = {
  id: true,
  customerName: true,
  phone: true,
  language: true,
  status: true,
  agentId: true,
  createdAt: true,
} satisfies Prisma.CallbackSelect;

@Injectable()
export class CallbacksService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly agentsService: AgentsService,
  ) {}

  async create(dto: CreateCallbackDto) {
    try {
      const callback = await this.prisma.$transaction(async (tx) => {
        const waiting = await tx.callback.create({
          data: {
            customerName: dto.customerName,
            phone: dto.phone,
            language: dto.language,
            requestKey: dto.requestKey,
          },
          select: callbackSelect,
        });
        await this.lockLanguage(dto.language, tx);
        const assigned = await this.assignFreeAgent(waiting.id, dto.language, tx);
        return assigned ?? waiting;
      });
      return { callback, created: true };
    } catch (error: any) {
      // Handle duplicate requestKey error (P2002) by returning the existing callback instead of throwing an error.
      if (error.code !== 'P2002') throw error;

      // Return the existing callback with the same requestKey instead of throwing an error.
      const callback = await this.prisma.callback.findUniqueOrThrow({
        where: { requestKey: dto.requestKey },
        select: callbackSelect,
      });
      return { callback, created: false };
    }
  }

  findAll({ status, page, pageSize }: ListCallbacksDto) {
    return this.prisma.extendedClient.callback.findManyAndCount({
      page,
      pageSize,
      where: { status },
      select: callbackSelect,
      orderBy: { id: 'desc' },
    });
  }

  assign(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const callback = await this.lockCallback(id, tx);
      if (callback.status !== 'WAITING') {
        throw new ConflictException({
          code: 'ALREADY_ASSIGNED',
          message: 'This callback has already been assigned',
        });
      }

      const assigned = await this.assignFreeAgent(id, callback.language, tx);
      if (!assigned) {
        throw new ConflictException({
          code: 'NO_AGENT_AVAILABLE',
          message: `No ${callback.language} agent is free right now. The callback is still waiting.`,
        });
      }

      return assigned;
    });
  }

  complete(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const callback = await this.lockCallback(id, tx);
      if (callback.status !== 'ASSIGNED') {
        throw new ConflictException({
          code: 'NOT_ASSIGNED',
          message: 'Only an assigned callback can be completed',
        });
      }

      return tx.callback.update({
        where: { id },
        data: { status: 'DONE' },
        select: callbackSelect,
      });
    });
  }

  private async assignFreeAgent(id: number, language: string, tx: Prisma.TransactionClient) {
    const agent = await this.pickFree(language, tx);
    if (!agent) return undefined;

    return tx.callback.update({
      where: { id },
      data: { status: 'ASSIGNED', agentId: agent.id },
      select: callbackSelect,
    });
  }

  // Reads the callback again after the lock, because its status may have changed while waiting.
  private async lockCallback(id: number, tx: Prisma.TransactionClient) {
    const callback = await tx.callback.findUnique({ where: { id }, select: { language: true } });
    if (!callback) throw new NotFoundException('Callback not found');

    await this.lockLanguage(callback.language, tx);
    return tx.callback.findUniqueOrThrow({
      where: { id },
      select: { status: true, language: true },
    });
  }

  // Locks the language for the first agent found with that language by incrementing maxOpen by 0.
  private async lockLanguage(language: string, tx: Prisma.TransactionClient) {
    const agent = await tx.agent.findFirst({
      where: { language },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    if (!agent) return;

    await tx.agent.update({
      where: { id: agent.id },
      data: { maxOpen: { increment: 0 } },
    });
  }

  // Picks a free agent for the given language with the fewest open callbacks.
  private async pickFree(language: string, tx: Prisma.TransactionClient) {
    const agents = await this.agentsService.findAll({ language, isActive: true }, tx);
    return agents
      .filter((agent) => agent.openCount < agent.maxOpen)
      .sort((a, b) => a.openCount - b.openCount || a.id - b.id)
      .at(0);
  }
}
