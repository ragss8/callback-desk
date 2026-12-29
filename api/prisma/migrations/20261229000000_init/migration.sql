-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CallbackStatus" AS ENUM ('WAITING', 'ASSIGNED', 'DONE');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('CREATED', 'ASSIGNED', 'COMPLETED');

-- CreateTable
CREATE TABLE "agents" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL,
    "max_open" INTEGER NOT NULL,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "callbacks" (
    "id" SERIAL NOT NULL,
    "customer_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "request_key" TEXT NOT NULL,
    "status" "CallbackStatus" NOT NULL DEFAULT 'WAITING',
    "agent_id" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "callbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "callback_events" (
    "id" SERIAL NOT NULL,
    "callback_id" INTEGER NOT NULL,
    "type" "EventType" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "callback_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "callbacks_request_key_key" ON "callbacks"("request_key");

-- CreateIndex
CREATE INDEX "callbacks_agent_id_status_idx" ON "callbacks"("agent_id", "status");

-- CreateIndex
CREATE INDEX "callbacks_status_id_idx" ON "callbacks"("status", "id");

-- CreateIndex
CREATE INDEX "callback_events_callback_id_id_idx" ON "callback_events"("callback_id", "id");

-- AddForeignKey
ALTER TABLE "callbacks" ADD CONSTRAINT "callbacks_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "callback_events" ADD CONSTRAINT "callback_events_callback_id_fkey" FOREIGN KEY ("callback_id") REFERENCES "callbacks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written, Prisma cannot express it: rule 2, agentId is null exactly while waiting.
ALTER TABLE "callbacks" ADD CONSTRAINT "callbacks_agent_matches_status"
  CHECK (("status" = 'WAITING') = ("agent_id" IS NULL));
