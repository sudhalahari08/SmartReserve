-- AlterTable
ALTER TABLE "Resource" ADD COLUMN     "ac" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cpu" TEXT,
ADD COLUMN     "furniture" TEXT,
ADD COLUMN     "internet" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "projector" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "soundSystem" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "systemCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "whiteboard" BOOLEAN NOT NULL DEFAULT false;
