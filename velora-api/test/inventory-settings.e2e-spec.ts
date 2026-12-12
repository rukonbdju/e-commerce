import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  AuditLog,
  InventoryMovement,
  StoreSetting,
  type ProductVariant,
} from '../src/database/models';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

type Row = Record<string, unknown> & { id: number };

describe('Inventory and settings', () => {
  let app: NestExpressApplication;
  let admin: Client;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
  });

  afterAll(() => app?.close());

  describe('inventory', () => {
    let taxonomy: Taxonomy;
    let variant: ProductVariant;

    beforeEach(async () => {
      taxonomy = await createTaxonomy();
      const product = await createProduct(taxonomy);
      variant = await createVariant(taxonomy, {
        productId: product.id,
        sku: 'AR-BLK-30',
        stockQuantity: 2,
      });
    });

    const adjust = (changeAmount: number, body: object = {}) =>
      admin.send('post', '/admin/inventory/adjust', {
        variantId: variant.id,
        changeAmount,
        reason: 'MANUAL_RESTOCK',
        ...body,
      });

    it('adjusts stock, the ledger and the audit log together', async () => {
      expect(await adjust(50, { note: 'New shipment' })).toMatchObject({
        status: 200,
        body: {
          data: {
            variantId: variant.id,
            movementType: 'MANUAL_RESTOCK',
            previousStock: 2,
            changeAmount: 50,
            newStock: 52,
            note: 'New shipment',
            adminId: admin.userId,
          },
        },
      });
      expect((await variant.reload()).stockQuantity).toBe(52);
      const log = await AuditLog.findOne({ rejectOnEmpty: true });
      expect(log.toJSON()).toMatchObject({
        adminId: admin.userId,
        action: 'INVENTORY_ADJUST',
        entityType: 'product_variant',
        entityId: variant.id,
        ipAddress: expect.stringMatching(/^10\.1\./) as string,
      });
    });

    it('never goes below zero (TC-ADM-04)', async () => {
      expect(await adjust(-5, { reason: 'MANUAL_DAMAGED' })).toMatchObject({
        status: 400,
        body: {
          error: {
            code: 'INSUFFICIENT_STOCK_FOR_ADJUSTMENT',
            details: [{ variantId: variant.id, requested: -5, available: 2 }],
          },
        },
      });
      expect((await variant.reload()).stockQuantity).toBe(2);
      expect(await InventoryMovement.count()).toBe(0);
      expect(await AuditLog.count()).toBe(0);
    });

    it('serializes simultaneous adjustments', async () => {
      const results = await Promise.all(
        Array.from({ length: 6 }, () => adjust(-1, { reason: 'MANUAL_CORRECTION' })),
      );
      const statuses = results.map(({ status }) => status).sort();
      expect(statuses).toEqual([200, 200, 400, 400, 400, 400]);
      expect((await variant.reload()).stockQuantity).toBe(0);
      expect(await InventoryMovement.sum('changeAmount')).toBe(-2);
    });

    it('rejects bad input', async () => {
      const invalid = { status: 400, body: { error: { code: 'VALIDATION_ERROR' } } };
      expect(await adjust(0)).toMatchObject(invalid);
      expect(await adjust(1.5)).toMatchObject(invalid);
      expect(await adjust(1, { reason: 'ORDER_RESERVE' })).toMatchObject(invalid);
      expect(await adjust(1, { variantId: 999 })).toMatchObject({ status: 404 });
    });

    it('lists stock levels and filters low stock', async () => {
      await createVariant(taxonomy, {
        productId: variant.productId,
        sku: 'AR-NVY-30',
        colorId: taxonomy.navy.id,
        stockQuantity: 6,
      });
      const list = async (query: string) =>
        (await admin.send<Row[]>('get', `/admin/inventory?${query}`)).body;
      expect((await list('')).meta).toMatchObject({ total: 2 });
      expect((await list('lowStockOnly=true')).data).toMatchObject([
        {
          sku: 'AR-BLK-30',
          stockQuantity: 2,
          product: { name: 'Air Runner Kids Sneaker' },
          size: { name: 'EU 30' },
          color: { name: 'Black' },
        },
      ]);
      expect((await list('lowStockOnly=false&q=nvy')).data).toMatchObject([{ sku: 'AR-NVY-30' }]);
    });

    it('filters the ledger by variant, type and Dhaka day', async () => {
      const add = (movementType: 'MANUAL_RESTOCK' | 'MANUAL_DAMAGED', createdAt: string) =>
        InventoryMovement.create({
          variantId: variant.id,
          movementType,
          previousStock: 1,
          changeAmount: 1,
          newStock: 2,
          createdAt: new Date(createdAt),
        });
      await add('MANUAL_RESTOCK', '2026-01-09T17:59:59Z'); // still 9 January in Dhaka
      const start = await add('MANUAL_RESTOCK', '2026-01-09T18:00:00Z');
      const end = await add('MANUAL_DAMAGED', '2026-01-10T17:59:59Z');
      await add('MANUAL_DAMAGED', '2026-01-10T18:00:00Z');

      const list = async (query: string) =>
        (await admin.send<Row[]>('get', `/admin/inventory/movements?${query}`)).body.data;
      const ids = async (query: string) => (await list(query)).map(({ id }) => id);
      const day = 'from=2026-01-10&to=2026-01-10';
      expect(await ids(day)).toEqual([end.id, start.id]);
      expect(await ids(`${day}&type=MANUAL_DAMAGED`)).toEqual([end.id]);
      expect(await ids(`variantId=${variant.id}`)).toHaveLength(4);
      expect(await ids('variantId=999')).toEqual([]);
      const bad = await admin.send('get', '/admin/inventory/movements?from=2026-02-30');
      expect(bad.status).toBe(400);

      // The ledger still names products that were deleted.
      await (await variant.reload({ include: 'product' })).product!.destroy();
      expect((await list(day))[0]).toMatchObject({
        variant: { sku: 'AR-BLK-30', product: { name: 'Air Runner Kids Sneaker' } },
      });
    });
  });

  describe('settings', () => {
    beforeEach(() =>
      StoreSetting.create({ supportEmail: 'help@example.com', supportPhone: '01700000000' }),
    );

    it('shows the public part to everyone', async () => {
      const { body } = await admin.send('get', '/settings/public');
      expect(body.data).toEqual({
        storeName: 'VELORA',
        tagline: 'Style for Every Generation.',
        logoUrl: null,
        supportEmail: 'help@example.com',
        supportPhone: '01700000000',
        storeAddress: null,
        maxCodAmount: 25000,
        maxCodItems: 10,
        freeDeliveryThreshold: 3000,
      });
    });

    it('lets the admin change them and audits the change', async () => {
      const changes = { storeName: 'VELORA BD', maxCodAmount: 30000, freeDeliveryThreshold: null };
      expect(await admin.send('patch', '/admin/settings', changes)).toMatchObject({
        status: 200,
        body: { data: { ...changes, orderPrefix: 'VLR', maxCodItems: 10 } },
      });
      expect((await admin.send('get', '/settings/public')).body.data).toMatchObject(changes);
      const log = await AuditLog.findOne({ rejectOnEmpty: true });
      expect(log.toJSON()).toMatchObject({
        action: 'SETTINGS_UPDATE',
        adminId: admin.userId,
        payload: {
          before: { storeName: 'VELORA', maxCodAmount: 25000, freeDeliveryThreshold: 3000 },
          after: changes,
        },
      });
    });

    it('rejects bad values', async () => {
      for (const body of [
        { storeName: null },
        { supportPhone: '12345' },
        { maxCodItems: 0 },
        { logoUrl: 'javascript:alert(1)' },
        { orderPrefix: 'a b' },
      ]) {
        expect((await admin.send('patch', '/admin/settings', body)).status).toBe(400);
      }
    });
  });
});
