-- CreateEnum
CREATE TYPE "Importance" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "importance" "Importance" NOT NULL DEFAULT 'MEDIUM';
