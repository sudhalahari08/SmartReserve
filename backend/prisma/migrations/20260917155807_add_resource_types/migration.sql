-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ResourceType" ADD VALUE 'CLASSROOM';
ALTER TYPE "ResourceType" ADD VALUE 'LIBRARY';
ALTER TYPE "ResourceType" ADD VALUE 'COMPUTER_CENTRE';
ALTER TYPE "ResourceType" ADD VALUE 'RESEARCH_LAB';
ALTER TYPE "ResourceType" ADD VALUE 'WORKSHOP';
ALTER TYPE "ResourceType" ADD VALUE 'CONFERENCE_ROOM';
