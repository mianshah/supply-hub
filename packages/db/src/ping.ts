import { prisma } from "./client.js";

export async function pingDatabase() {
  await prisma.$queryRaw`select 1`;
}
