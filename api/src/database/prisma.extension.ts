import { Prisma } from '../generated/prisma/client.js';

type Paging = { page: number; pageSize: number };

export const findManyAndCountExtension = Prisma.defineExtension({
  name: 'findManyAndCount',
  model: {
    $allModels: {
      async findManyAndCount<T, A>(
        this: T,
        args: Prisma.Exact<A, Prisma.Args<T, 'findMany'> & Paging>,
      ): Promise<{ items: Prisma.Result<T, A, 'findMany'>; total: number }> {
        const { page, pageSize, ...query } = args as any;
        const model = Prisma.getExtensionContext(this) as any;
        const [items, total] = await Promise.all([
          model.findMany({ ...query, skip: (page - 1) * pageSize, take: pageSize }),
          model.count({ where: query.where }),
        ]);
        return { items, total };
      },
    },
  },
});
