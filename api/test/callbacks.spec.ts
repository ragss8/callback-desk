import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { DatabaseService } from '../src/database/prisma.service.js';

let app: INestApplication<App>;
let prisma: DatabaseService;
let api: ReturnType<typeof request>;

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication();
  await app.listen(0);
  prisma = app.get(DatabaseService);
  api = request(app.getHttpServer());
});
beforeEach(async () => {
  await prisma.callbackEvent.deleteMany();
  await prisma.callback.deleteMany();
});
afterAll(() => app.close());

const ravi = { customerName: 'Ravi', phone: '9876543210', language: 'hindi' };

const create = (language = 'hindi') =>
  api.post('/callbacks').send({ ...ravi, language, requestKey: crypto.randomUUID() });
async function createWaiting(language = 'hindi') {
  const { id } = await prisma.callback.create({
    data: {
      ...ravi,
      language,
      requestKey: crypto.randomUUID(),
      events: { create: { type: 'CREATED' } },
    },
  });
  return id;
}
const createManyWaiting = (count: number, language?: string) =>
  Promise.all(Array.from({ length: count }, () => createWaiting(language)));
const assign = (id: number) => api.post(`/callbacks/${id}/assign`);
const complete = (id: number) => api.post(`/callbacks/${id}/complete`);
const eventTypes = async (id: number) =>
  (
    await prisma.callbackEvent.findMany({ where: { callbackId: id }, orderBy: { id: 'asc' } })
  ).map((event) => event.type);
const openCounts = async () =>
  (await api.get('/agents').expect(200)).body.map((a: { openCount: number }) => a.openCount);
const tally = (responses: request.Response[]) =>
  responses.reduce<Record<string, number>>((counts, { status, body }) => {
    const result = body.code ?? status;
    return { ...counts, [result]: (counts[result] ?? 0) + 1 };
  }, {});

describe('create', () => {
  it('returns the new callback, already assigned to a free agent', async () => {
    const { body } = await api.post('/callbacks').send({ ...ravi, requestKey: 'a' }).expect(201);
    expect(body).toEqual({
      id: expect.any(Number),
      ...ravi,
      status: 'ASSIGNED',
      agentId: 1,
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
    });
    expect(await eventTypes(body.id)).toEqual(['CREATED', 'ASSIGNED']);
  });

  it('leaves the new callback waiting when nobody is free', async () => {
    await create('kannada').expect(201);
    const { body } = await create('kannada').expect(201);
    expect(body).toMatchObject({ status: 'WAITING', agentId: null });
    expect(await eventTypes(body.id)).toEqual(['CREATED']);
  });

  it.each([
    ['missing name', { customerName: undefined }],
    ['blank name', { customerName: '  ' }],
    ['9 digits', { phone: '987654321' }],
    ['11 digits', { phone: '98765432101' }],
    ['letters in phone', { phone: '98765abcde' }],
    ['unknown language', { language: 'french' }],
    ['missing request key', { requestKey: undefined }],
  ])('rejects %s', async (_, change) => {
    const { body } = await api
      .post('/callbacks')
      .send({ ...ravi, requestKey: 'a', ...change })
      .expect(400);
    expect(body).toEqual({ code: 'BAD_REQUEST', message: expect.any(String) });
    expect(await prisma.callback.count()).toBe(0);
  });

  it('creates one callback when the same key arrives 20 times at once', async () => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => api.post('/callbacks').send({ ...ravi, requestKey: 'a' })),
    );
    expect(tally(responses)).toEqual({ 201: 1, 200: 19 });
    expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
    expect(await prisma.callback.count()).toBe(1);
    expect(await prisma.callbackEvent.count()).toBe(2);
  });
});

describe('list', () => {
  it('filters, pages and puts the newest first', async () => {
    const ids: number[] = [];
    for (let i = 0; i < 5; i++) ids.push(await createWaiting());
    const [first, second, third] = ids;
    await assign(third).expect(200);

    const page = await api.get('/callbacks?status=WAITING&page=2&pageSize=2').expect(200);
    expect(page.body.total).toBe(4);
    expect(page.body.items.map((c: { id: number }) => c.id)).toEqual([second, first]);

    const all = await api.get('/callbacks?status=&page=&pageSize=').expect(200);
    expect(all.body.items.map((c: { id: number }) => c.id)).toEqual(ids.toReversed());
    await api.get('/callbacks?status=NOPE').expect(400);
  });
});

describe('assign and complete', () => {
  it('picks the fewest open, then the lowest ID, and never an inactive agent', async () => {
    const agentIds: (number | string)[] = [];
    for (const id of await createManyWaiting(5)) {
      const { body } = await assign(id);
      agentIds.push(body.agentId ?? body.code);
    }
    expect(agentIds).toEqual([1, 2, 1, 2, 'NO_AGENT_AVAILABLE']);
  });

  it('leaves a callback waiting when nobody is free, until it is assigned by hand', async () => {
    const [first, second] = [await createWaiting('kannada'), await createWaiting('kannada')];
    await assign(first).expect(200);
    expect((await assign(second).expect(409)).body.code).toBe('NO_AGENT_AVAILABLE');

    await complete(first).expect(200);
    expect(await eventTypes(second)).toEqual(['CREATED']);
    expect(await openCounts()).toEqual([0, 0, 0, 0, 0]);

    expect((await assign(second).expect(200)).body).toMatchObject({ status: 'ASSIGNED', agentId: 4 });
    expect(await eventTypes(second)).toEqual(['CREATED', 'ASSIGNED']);
  });

  it('allows only WAITING to ASSIGNED to DONE and records each step', async () => {
    const id = await createWaiting();
    expect((await complete(id).expect(409)).body.code).toBe('NOT_ASSIGNED');
    await assign(id).expect(200);
    expect((await assign(id).expect(409)).body.code).toBe('ALREADY_ASSIGNED');
    expect((await complete(id).expect(200)).body).toMatchObject({ status: 'DONE', agentId: 1 });
    expect((await complete(id).expect(409)).body.code).toBe('NOT_ASSIGNED');
    expect((await assign(id).expect(409)).body.code).toBe('ALREADY_ASSIGNED');
    expect(await eventTypes(id)).toEqual(['CREATED', 'ASSIGNED', 'COMPLETED']);
  });

  it('returns 404 for an unknown callback', async () => {
    expect((await assign(0).expect(404)).body.code).toBe('NOT_FOUND');
    expect((await complete(0).expect(404)).body.code).toBe('NOT_FOUND');
  });
});

describe('simultaneous requests', () => {
  it('never takes an agent over the limit', async () => {
    const hindi = await createManyWaiting(30);
    const tamil = await createManyWaiting(10, 'tamil');
    const responses = await Promise.all([...hindi, ...tamil].map((id) => assign(id)));

    expect(tally(responses)).toEqual({ 200: 7, NO_AGENT_AVAILABLE: 33 });
    expect(await openCounts()).toEqual([2, 2, 0, 0, 3]);
  });

  it('never takes an agent over the limit when 30 callbacks are created at once', async () => {
    const responses = await Promise.all(Array.from({ length: 30 }, () => create()));
    expect(responses.every((response) => response.status === 201)).toBe(true);
    expect(responses.filter((response) => response.body.status === 'ASSIGNED')).toHaveLength(4);
    expect(await openCounts()).toEqual([2, 2, 0, 0, 0]);
  });

  it('assigns one callback once when 20 requests arrive for it', async () => {
    const id = await createWaiting('kannada');
    const responses = await Promise.all(Array.from({ length: 20 }, () => assign(id)));
    expect(tally(responses)).toEqual({ 200: 1, ALREADY_ASSIGNED: 19 });
    expect(await eventTypes(id)).toEqual(['CREATED', 'ASSIGNED']);
  });

  it('completes one callback once when 20 requests arrive for it', async () => {
    const id = await createWaiting();
    await assign(id);
    const responses = await Promise.all(Array.from({ length: 20 }, () => complete(id)));
    expect(tally(responses)).toEqual({ 200: 1, NOT_ASSIGNED: 19 });
    expect(await eventTypes(id)).toEqual(['CREATED', 'ASSIGNED', 'COMPLETED']);
  });
});
