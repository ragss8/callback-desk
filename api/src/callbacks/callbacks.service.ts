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

  async create({ customerName, phone, language, requestKey }: CreateCallbackDto) {
    try {
      const callback = await this.prisma.callback.create({
        data: {
          customerName,
          phone,
          language,
          requestKey,
          events: { create: { type: 'CREATED' } },
        },
        select: callbackSelect,
      });
      return { callback, created: true };
    } catch (error) {
      const isDuplicate =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
      if (!isDuplicate) throw error;

      const callback = await this.prisma.callback.findUniqueOrThrow({
        where: { requestKey },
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

  findEvents(callbackId: number) {
    return this.prisma.callbackEvent.findMany({
      where: { callbackId },
      select: { type: true, createdAt: true },
      orderBy: { id: 'asc' },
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

      const agent = await this.agentsService.pickFree(callback.language, tx);
      if (!agent) {
        throw new ConflictException({
          code: 'NO_AGENT_AVAILABLE',
          message: `No ${callback.language} agent is free right now. The callback is still waiting.`,
        });
      }

      return tx.callback.update({
        where: { id },
        data: { status: 'ASSIGNED', agentId: agent.id, events: { create: { type: 'ASSIGNED' } } },
        select: callbackSelect,
      });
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
        data: { status: 'DONE', events: { create: { type: 'COMPLETED' } } },
        select: callbackSelect,
      });
    });
  }

  // No change, only a lock: a second request for this callback waits here.
  private async lockCallback(id: number, tx: Prisma.TransactionClient) {
    const [callback] = await tx.callback.updateManyAndReturn({
      where: { id },
      data: { agentId: { increment: 0 } },
      select: { status: true, language: true },
    });
    if (!callback) throw new NotFoundException('Callback not found');
    return callback;
  }
}
