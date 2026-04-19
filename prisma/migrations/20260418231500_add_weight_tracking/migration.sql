ALTER TABLE "User"
ADD COLUMN "goalWeight" DOUBLE PRECISION;

CREATE TABLE "WeightLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "weight" DOUBLE PRECISION NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "WeightLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WeightLog_userId_date_key" ON "WeightLog"("userId", "date");
CREATE INDEX "WeightLog_userId_date_idx" ON "WeightLog"("userId", "date" ASC);

ALTER TABLE "WeightLog"
ADD CONSTRAINT "WeightLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
