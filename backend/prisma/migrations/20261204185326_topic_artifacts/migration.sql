-- CreateEnum
CREATE TYPE "ArtifactType" AS ENUM ('NOTE', 'QUIZ', 'TASK');

-- CreateTable
CREATE TABLE "TopicArtifact" (
    "id" SERIAL NOT NULL,
    "type" "ArtifactType" NOT NULL,
    "title" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "submission" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "topicId" INTEGER NOT NULL,

    CONSTRAINT "TopicArtifact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TopicArtifact_topicId_createdAt_idx" ON "TopicArtifact"("topicId", "createdAt");

-- AddForeignKey
ALTER TABLE "TopicArtifact" ADD CONSTRAINT "TopicArtifact_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
