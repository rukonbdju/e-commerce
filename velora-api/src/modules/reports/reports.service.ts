import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { col, Op, QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import {
  dhakaDay,
  dhakaMinute,
  endOfDhakaDay,
  lastDhakaDays,
  startOfDhakaDay,
  type DayRange,
} from '../../common/utils/dhaka-date.util';
import { Product, ProductVariant } from '../../database/models';
import { ORDER_STATUSES, type OrderStatus } from '../../database/models/order.model';
import { csvRow, type CsvCell } from './csv';

/** Leaves out orders whose sale did not last. */
const COUNTS_AS_SALE = `o.status NOT IN ('CANCELLED', 'FAILED_DELIVERY', 'RETURNED')`;

/**
 * What one order adds to each figure. The report sums these and the CSV export lists them,
 * so the two always agree. Revenue includes the delivery charge.
 */
const AMOUNTS = {
  grossRevenue: 'o.total_payable',
  netRevenue: `IF(${COUNTS_AS_SALE}, o.total_payable, 0)`,
  /** The part of the net revenue that is for delivery. */
  deliveryCharges: `IF(${COUNTS_AS_SALE}, o.delivery_charge, 0)`,
  cashCollected: `IF(o.is_cash_collected AND o.status <> 'RETURNED', o.cash_collected_amount, 0)`,
  /** The order came back after the cash came in, so the customer gets a refund. */
  cashOnReturned: `IF(o.is_cash_collected AND o.status = 'RETURNED', o.cash_collected_amount, 0)`,
  /** The parcel left the store, but its cash is not recorded yet. */
  cashReceivable: `IF(NOT o.is_cash_collected AND o.status IN ('SHIPPED', 'DELIVERED'), o.total_payable, 0)`,
};
type Amounts = Record<keyof typeof AMOUNTS, number>;

const amountColumns = (wrap = (sql: string) => sql) =>
  Object.entries(AMOUNTS)
    .map(([name, sql]) => `${wrap(sql)} AS ${name}`)
    .join(', ');

/** Sequelize would write a Date into raw SQL in the server's time zone; the columns hold UTC. */
const sqlTime = (time: Date) => time.toISOString().slice(0, 19).replace('T', ' ');

const PLACED_IN_RANGE = 'o.created_at >= :start AND o.created_at < :end';
const rangeValues = ({ from = '1970-01-02', to = '9999-12-30' }: DayRange) => ({
  start: sqlTime(startOfDhakaDay(from)),
  end: sqlTime(endOfDhakaDay(to)),
});

const TOP_COUNT = 10;
const OVERVIEW_DAYS = 7;
const EXPORT_BATCH = 500;

interface ExportRow extends Amounts {
  id: number;
  orderNumber: string;
  createdAt: Date;
  status: OrderStatus;
  recipientName: string | null;
  phone: string | null;
  district: string | null;
  itemsCount: number;
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  cashCollectedAt: Date | null;
  courierName: string | null;
  trackingCode: string | null;
}

const EXPORT_COLUMNS: [string, (row: ExportRow) => CsvCell][] = [
  ['Order', (row) => row.orderNumber],
  ['Placed (Dhaka)', (row) => dhakaMinute(row.createdAt)],
  ['Status', (row) => row.status],
  ['Customer', (row) => row.recipientName],
  ['Phone', (row) => row.phone],
  ['District', (row) => row.district],
  ['Items', (row) => row.itemsCount],
  ['Subtotal', (row) => row.subtotal],
  ['Discount', (row) => row.discountAmount],
  ['Delivery', (row) => row.deliveryCharge],
  ['Total payable', (row) => row.grossRevenue],
  ['Net revenue', (row) => row.netRevenue],
  ['COD collected', (row) => row.cashCollected],
  ['Collected on returned', (row) => row.cashOnReturned],
  ['COD receivable', (row) => row.cashReceivable],
  ['Collected at (Dhaka)', (row) => row.cashCollectedAt && dhakaMinute(row.cashCollectedAt)],
  ['Courier', (row) => row.courierName],
  ['Tracking code', (row) => row.trackingCode],
];

@Injectable()
export class ReportsService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  /** How the store is doing right now. */
  async overview() {
    const now = new Date();
    const [[orders], days, productsCount, lowStockVariants] = await Promise.all([
      this.select<{ pendingOrders: number; cashCollectedToday: number; cashReceivable: number }>(
        `SELECT COALESCE(SUM(o.status = 'PENDING'), 0) AS pendingOrders,
           COALESCE(SUM(IF(o.cash_collected_at >= :today, ${AMOUNTS.cashCollected}, 0)), 0)
             AS cashCollectedToday,
           COALESCE(SUM(${AMOUNTS.cashReceivable}), 0) AS cashReceivable
         FROM orders o`,
        { today: sqlTime(startOfDhakaDay(dhakaDay(now))) },
      ),
      this.ordersPerDay(lastDhakaDays(OVERVIEW_DAYS, now)),
      Product.count(),
      // The same variants as `/admin/inventory?lowStockOnly=true`.
      ProductVariant.count({
        where: { stockQuantity: { [Op.lte]: col('ProductVariant.low_stock_threshold') } },
        include: [{ model: Product, required: true }],
      }),
    ]);
    return {
      todayOrders: days.at(-1)!.orders,
      ...orders!,
      productsCount,
      lowStockVariants,
      days,
    };
  }

  /** Covers the orders placed in the range, whenever their cash came in. */
  async sales(range: DayRange) {
    const values = rangeValues(range);
    const [statuses, [amounts], topProducts, topCategories] = await Promise.all([
      this.select<{ status: OrderStatus; count: number }>(
        `SELECT o.status, COUNT(*) AS count FROM orders o WHERE ${PLACED_IN_RANGE} GROUP BY o.status`,
        values,
      ),
      this.select<Amounts>(
        `SELECT ${amountColumns((sql) => `COALESCE(SUM(${sql}), 0)`)}
         FROM orders o WHERE ${PLACED_IN_RANGE}`,
        values,
      ),
      // Deleted products were sold too.
      this.select<{ productId: number | null; name: string; quantity: number; sales: number }>(
        `SELECT oi.product_id AS productId,
           COALESCE(MAX(p.name), MAX(oi.product_name_snapshot)) AS name,
           SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS sales
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         LEFT JOIN products p ON p.id = oi.product_id
         WHERE ${PLACED_IN_RANGE} AND ${COUNTS_AS_SALE}
         GROUP BY oi.product_id, IF(oi.product_id IS NULL, oi.product_name_snapshot, NULL)
         ORDER BY sales DESC, SUM(oi.quantity) DESC, oi.product_id LIMIT ${TOP_COUNT}`,
        values,
      ),
      this.select<{
        categoryId: number;
        name: string;
        parentName: string | null;
        quantity: number;
        sales: number;
      }>(
        `SELECT c.id AS categoryId, MAX(c.name) AS name, MAX(parent.name) AS parentName,
           SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS sales
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         JOIN products p ON p.id = oi.product_id
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN categories parent ON parent.id = c.parent_id
         WHERE ${PLACED_IN_RANGE} AND ${COUNTS_AS_SALE}
         GROUP BY c.id
         ORDER BY sales DESC, SUM(oi.quantity) DESC, c.id LIMIT ${TOP_COUNT}`,
        values,
      ),
    ]);
    const countOf = (status: OrderStatus) =>
      statuses.find((group) => group.status === status)?.count ?? 0;
    return {
      ordersCount: statuses.reduce((sum, { count }) => sum + count, 0),
      statusCounts: Object.fromEntries(ORDER_STATUSES.map((status) => [status, countOf(status)])),
      ...amounts!,
      topProducts,
      topCategories,
    };
  }

  /** CSV text, oldest order first. Reads in batches, so a long list needs little memory. */
  async *exportOrders(range: DayRange): AsyncGenerator<string> {
    // Excel needs the byte order mark to recognize UTF-8.
    yield '﻿' + csvRow(EXPORT_COLUMNS.map(([title]) => title));
    const values = rangeValues(range);
    let afterId = 0;
    for (;;) {
      const rows = await this.select<ExportRow>(
        `SELECT o.id, o.order_number AS orderNumber, o.created_at AS createdAt, o.status,
           a.recipient_name AS recipientName, a.phone, a.district,
           (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id)
             AS itemsCount,
           o.subtotal, o.discount_amount AS discountAmount, o.delivery_charge AS deliveryCharge,
           o.cash_collected_at AS cashCollectedAt, o.courier_name AS courierName,
           o.tracking_code AS trackingCode, ${amountColumns()}
         FROM orders o LEFT JOIN order_addresses a ON a.order_id = o.id
         WHERE ${PLACED_IN_RANGE} AND o.id > :afterId
         ORDER BY o.id LIMIT ${EXPORT_BATCH}`,
        { ...values, afterId },
      );
      if (rows.length > 0) {
        yield rows.map((row) => csvRow(EXPORT_COLUMNS.map(([, cell]) => cell(row)))).join('');
      }
      if (rows.length < EXPORT_BATCH) return;
      afterId = rows.at(-1)!.id;
    }
  }

  /** Every order placed, whatever became of it. */
  private async ordersPerDay(days: string[]): Promise<{ day: string; orders: number }[]> {
    const counts = await this.select<{ day: string; orders: number }>(
      `SELECT DATE_FORMAT(o.created_at + INTERVAL 6 HOUR, '%Y-%m-%d') AS day, COUNT(*) AS orders
       FROM orders o WHERE ${PLACED_IN_RANGE} GROUP BY day`,
      rangeValues({ from: days[0], to: days.at(-1) }),
    );
    return days.map((day) => ({
      day,
      orders: counts.find((count) => count.day === day)?.orders ?? 0,
    }));
  }

  private select<T extends object>(
    sql: string,
    replacements: Record<string, string | number>,
  ): Promise<T[]> {
    return this.sequelize.query<T>(sql, { type: QueryTypes.SELECT, replacements });
  }
}
