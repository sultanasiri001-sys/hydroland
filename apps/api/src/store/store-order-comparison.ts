import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Period = { from: string; to: string; start: Date; end: Date };
type Measures = { orderCount: string; totalMinor: string };
type Aggregate = Measures & { period: 'current' | 'comparison'; currency: string; status: string };

/** Calendar days are inclusive in Riyadh, just like the existing order detail report. */
export function storeOrderPeriod(from: unknown, to: unknown): Period {
  const day = (value: unknown) => {
    if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException('حدد تاريخي البداية والنهاية لكل فترة.');
    }
    const parsed = new Date(value + 'T00:00:00Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException('أدخل تاريخًا صحيحًا.');
    }
    return { value, time: parsed.getTime() - 3 * 60 * 60 * 1000 };
  };
  const first = day(from), last = day(to);
  if (last.time < first.time) throw new BadRequestException('سبق تاريخ النهاية تاريخ البداية.');
  return { from: first.value, to: last.value, start: new Date(first.time), end: new Date(last.time + 86400000) };
}

export async function compareStoreOrders(tx: Prisma.TransactionClient, organizationId: string, current: Period, comparison: Period) {
  // Aggregate the original seller lines, never the order's mixed-seller total or current catalog price.
  // No detail-page LIMIT: one order is counted once per currency/status/period even with several lines.
  // SUM(bigint) stays numeric in PostgreSQL; decimal strings preserve values above Number.MAX_SAFE_INTEGER.
  // Prisma DateTime columns store UTC without a time zone; bind instants explicitly, independent of session TimeZone.
  const aggregates = await tx.$queryRaw<Aggregate[]>(Prisma.sql`
    WITH periods AS (
      SELECT 'current'::text AS period, (${current.start}::timestamptz AT TIME ZONE 'UTC') AS start_at, (${current.end}::timestamptz AT TIME ZONE 'UTC') AS end_at
      UNION ALL
      SELECT 'comparison'::text, (${comparison.start}::timestamptz AT TIME ZONE 'UTC'), (${comparison.end}::timestamptz AT TIME ZONE 'UTC')
    ), seller_orders AS (
      SELECT periods.period, o.id, o.currency, o.status,
        sum(i.quantity::bigint * i."unitPriceMinor") AS original_value
      FROM periods
      JOIN "StoreOrder" o ON o."createdAt" >= periods.start_at AND o."createdAt" < periods.end_at
      JOIN "StoreOrderItem" i ON i."orderId" = o.id
      JOIN "StoreProduct" p ON p.id = i."productId"
      WHERE (i."contractSnapshot"->'issuer'->>'organizationId' = ${organizationId}
        OR (i."contractSnapshot" IS NULL AND p."organizationId"::text = ${organizationId}))
      GROUP BY periods.period, o.id, o.currency, o.status
    )
    SELECT period, currency, status, count(*)::text AS "orderCount", sum(original_value)::text AS "totalMinor"
    FROM seller_orders
    GROUP BY period, currency, status
    ORDER BY currency, status, period
  `);
  const groups = new Map<string, { currency: string; status: string; current: Measures; comparison: Measures }>();
  for (const row of aggregates) {
    const key = JSON.stringify([row.currency, row.status]);
    const group = groups.get(key) ?? {
      currency: row.currency, status: row.status,
      current: { orderCount: '0', totalMinor: '0' }, comparison: { orderCount: '0', totalMinor: '0' },
    };
    group[row.period] = { orderCount: row.orderCount, totalMinor: row.totalMinor };
    groups.set(key, group);
  }
  return {
    basis: 'ORIGINAL_STORE_ORDER_ITEMS', timeZone: 'Asia/Riyadh',
    current: { from: current.from, to: current.to }, comparison: { from: comparison.from, to: comparison.to },
    groups: [...groups.values()].map(group => ({ ...group, change: {
      orderCount: (BigInt(group.current.orderCount) - BigInt(group.comparison.orderCount)).toString(),
      totalMinor: (BigInt(group.current.totalMinor) - BigInt(group.comparison.totalMinor)).toString(),
    } })),
  };
}
