CREATE TYPE "ServiceStatus" AS ENUM ('pending', 'online', 'offline');

CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Service" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "url" VARCHAR(2048) NOT NULL,
    "status" "ServiceStatus" NOT NULL DEFAULT 'pending',
    "lastCheckedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Metric" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "responseTimeMs" INTEGER,
    "httpStatus" INTEGER,
    "available" BOOLEAN NOT NULL,
    "error" VARCHAR(500),
    "checkedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Metric_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Incident" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ(3),
    "httpStatus" INTEGER,
    "message" VARCHAR(500) NOT NULL,
    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Service_userId_url_key" ON "Service"("userId", "url");
CREATE INDEX "Service_userId_createdAt_idx" ON "Service"("userId", "createdAt");
CREATE INDEX "Service_status_lastCheckedAt_idx" ON "Service"("status", "lastCheckedAt");
CREATE INDEX "Metric_serviceId_checkedAt_idx" ON "Metric"("serviceId", "checkedAt");
CREATE INDEX "Metric_checkedAt_idx" ON "Metric"("checkedAt");
CREATE INDEX "Incident_serviceId_startedAt_idx" ON "Incident"("serviceId", "startedAt");
CREATE INDEX "Incident_resolvedAt_idx" ON "Incident"("resolvedAt");

ALTER TABLE "Service" ADD CONSTRAINT "Service_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Metric" ADD CONSTRAINT "Metric_serviceId_fkey"
    FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_serviceId_fkey"
    FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
