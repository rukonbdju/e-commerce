import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AuditLog, DeliveryZone, DeliveryZoneDistrict } from '../src/database/models';
import { DeliveryService } from '../src/modules/delivery/delivery.service';
import { orderTotals } from '../src/modules/delivery/order-totals';
import { createClient, type Client } from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

interface Zone {
  id: number;
  chargeBdt: number;
  isDefaultOutside: boolean;
  districts: { division: string; district: string; area: string | null }[];
}

const place = (district: string, area: string | null = null) => ({
  division: 'Dhaka',
  district,
  area,
});

describe('Delivery zones', () => {
  let app: NestExpressApplication;
  let admin: Client;
  let city: DeliveryZone;
  let suburbs: DeliveryZone;
  let outside: DeliveryZone;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
    city = await DeliveryZone.create({ name: 'City', chargeBdt: 80 });
    suburbs = await DeliveryZone.create({ name: 'Suburbs', chargeBdt: 100 });
    outside = await DeliveryZone.create({
      name: 'Outside',
      chargeBdt: 140,
      isDefaultOutside: true,
    });
    await DeliveryZoneDistrict.bulkCreate([
      { ...place('Dhaka'), deliveryZoneId: city.id },
      { ...place('Dhaka', 'Savar'), deliveryZoneId: suburbs.id },
      { ...place('Gazipur'), deliveryZoneId: suburbs.id },
    ]);
  });

  afterAll(() => app?.close());

  const path = (zone: { id: number }) => `/admin/delivery-zones/${zone.id}`;
  const patch = (zone: { id: number }, body: object) => admin.send<Zone>('patch', path(zone), body);
  const failure = (status: number, code: string) => ({
    status,
    body: { success: false, error: { code } },
  });
  const defaults = async () =>
    (await DeliveryZone.findAll({ where: { isDefaultOutside: true } })).map(({ id }) => id);

  describe('resolving an address', () => {
    const chargeFor = async (district: string, area: string) =>
      (await app.get(DeliveryService).resolveZone({ district, area })).chargeBdt;

    it('prefers the area, then the district, then the default zone', async () => {
      expect(await chargeFor('Dhaka', 'Dhanmondi')).toBe(80);
      expect(await chargeFor('Dhaka', ' savar ')).toBe(100);
      expect(await chargeFor('Gazipur', 'Tongi')).toBe(100);
      expect(await chargeFor('Sylhet', 'Savar')).toBe(140);
    });

    it('skips inactive zones', async () => {
      await suburbs.update({ isActive: false });
      expect(await chargeFor('Dhaka', 'Savar')).toBe(80);
      expect(await chargeFor('Gazipur', 'Tongi')).toBe(140);
    });

    it('charges for delivery below the threshold (TC-CHK-04)', async () => {
      const fee = async (district: string, subtotal: number) =>
        orderTotals({
          subtotal,
          discount: 0,
          charge: await chargeFor(district, 'Sadar'),
          freeDeliveryThreshold: 3000,
        }).deliveryCharge;
      expect(await fee('Dhaka', 2000)).toBe(80);
      expect(await fee('Sylhet', 2000)).toBe(140);
      expect(await fee('Sylhet', 3200)).toBe(0);
    });

    it('says so when nothing is configured', async () => {
      await DeliveryZone.destroy({ where: {} });
      await expect(chargeFor('Dhaka', 'Savar')).rejects.toMatchObject({ status: 503 });
    });
  });

  it('lists active zones and all districts to everyone', async () => {
    await city.update({ isActive: false });
    const res = await request(app.getHttpServer()).get('/api/v1/delivery-zones').expect(200);
    const { data } = res.body as { data: { zones: Zone[]; divisions: unknown[] } };
    expect(data.divisions).toHaveLength(8);
    expect(data.zones).toEqual([
      {
        id: suburbs.id,
        name: 'Suburbs',
        chargeBdt: 100,
        estimatedDays: null,
        isDefaultOutside: false,
        districts: [place('Dhaka', 'Savar'), place('Gazipur')],
      },
      expect.objectContaining({ id: outside.id, districts: [] }),
    ]);
  });

  it('lets only admins change zones', async () => {
    const customer = await createClient(app, 'CUSTOMER');
    expect(await customer.send('patch', path(city), { chargeBdt: 1 })).toMatchObject(
      failure(403, 'FORBIDDEN'),
    );
    await request(app.getHttpServer()).get('/api/v1/admin/delivery-zones').expect(401);
  });

  it('creates, updates and deletes a zone, with an audit trail', async () => {
    const created = await admin.send<Zone>('post', '/admin/delivery-zones', {
      name: 'Chattogram City',
      chargeBdt: 120,
      estimatedDays: '2-4 Business Days',
      districts: [{ division: 'Chattogram', district: 'Chattogram' }],
    });
    expect(created).toMatchObject({
      status: 201,
      body: {
        data: {
          chargeBdt: 120,
          isActive: true,
          isDefaultOutside: false,
          districts: [{ division: 'Chattogram', district: 'Chattogram', area: null }],
        },
      },
    });
    const zone = created.body.data;

    const charged = await patch(zone, { chargeBdt: 130 });
    expect(charged.body.data).toMatchObject({ chargeBdt: 130, districts: zone.districts });
    expect((await patch(zone, { districts: [] })).body.data.districts).toEqual([]);
    expect((await admin.send('delete', path(zone))).status).toBe(200);

    const logs = await AuditLog.findAll({ order: ['id'] });
    expect(logs.map(({ action }) => action)).toEqual([
      'DELIVERY_ZONE_CREATE',
      'DELIVERY_ZONE_UPDATE',
      'DELIVERY_ZONE_UPDATE',
      'DELIVERY_ZONE_DELETE',
    ]);
    expect(logs[1]).toMatchObject({
      adminId: admin.userId,
      entityId: zone.id,
      payload: { before: { chargeBdt: 120 }, after: { chargeBdt: 130 } },
    });
  });

  it('rejects bad values', async () => {
    expect(await patch(city, { name: 'Suburbs' })).toMatchObject(failure(409, 'NAME_TAKEN'));
    expect(await patch(city, { chargeBdt: -1 })).toMatchObject(failure(400, 'VALIDATION_ERROR'));
    expect(await patch(city, { districts: [place('Sylhet')] })).toMatchObject(
      failure(400, 'INVALID_DISTRICT'),
    );
    expect(await patch({ id: 999 }, {})).toMatchObject(failure(404, 'DELIVERY_ZONE_NOT_FOUND'));
  });

  it('keeps each district and area in one zone, and saves nothing otherwise', async () => {
    for (const districts of [
      [place('Dhaka'), place('Gazipur')],
      [place('Dhaka', 'SAVAR')],
      [place('Dhaka'), place('Dhaka')],
    ]) {
      expect(await patch(city, { districts, chargeBdt: 1 })).toMatchObject(
        failure(409, 'DISTRICT_TAKEN'),
      );
    }
    expect((await city.reload()).chargeBdt).toBe(80);
    expect(await DeliveryZoneDistrict.count()).toBe(3);
  });

  it('always has one active default zone', async () => {
    for (const body of [{ isDefaultOutside: false }, { isActive: false }]) {
      expect(await patch(outside, body)).toMatchObject(failure(409, 'DEFAULT_ZONE_REQUIRED'));
    }
    expect(await admin.send('delete', path(outside))).toMatchObject(
      failure(409, 'DEFAULT_ZONE_REQUIRED'),
    );
    expect(await defaults()).toEqual([outside.id]);

    expect((await patch(city, { isDefaultOutside: true })).status).toBe(200);
    expect(await defaults()).toEqual([city.id]);

    await DeliveryZone.destroy({ where: {} });
    const first = await admin.send<Zone>('post', '/admin/delivery-zones', {
      name: 'Everywhere',
      chargeBdt: 100,
    });
    expect(first.body.data.isDefaultOutside).toBe(true);
  });
});
