import { prisma } from "./db";
import { formatSequence } from "./utils";

/**
 * Generates sequential document codes atomically inside a transaction.
 * Note: J.O. starting sequence is intentionally NOT editable in the Admin UI —
 * it is configured once at final launch and locked afterwards.
 */
async function nextSequenceNumber(key: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const row = await tx.appSetting.findUnique({ where: { key } });
    const current = Number(row?.value ?? "1");
    await tx.appSetting.upsert({
      where: { key },
      update: { value: String(current + 1) },
      create: { key, value: String(current + 1) },
    });
    return current;
  });
}

export async function generateNextClientCode(): Promise<string> {
  const n = await nextSequenceNumber("nextClientSequence");
  return `CL-${formatSequence(n, 4)}`;
}

export async function generateNextEstimateNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const n = await nextSequenceNumber("nextEstimateSequence");
  return `EST-${year}-${formatSequence(n, 4)}`;
}

export async function generateNextProformaNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const n = await nextSequenceNumber("nextProformaSequence");
  return `PI-${year}-${formatSequence(n, 4)}`;
}
