import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { definedOnly } from '../../database/model-helpers';
import { StoreSetting } from '../../database/models';
import { recordAudit, type Actor } from '../audit/audit';
import type { UpdateSettingsDto } from './update-settings.dto';

@Injectable()
export class SettingsService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  async get(transaction?: Transaction): Promise<StoreSetting> {
    const settings = await StoreSetting.findByPk(1, {
      transaction,
      lock: transaction?.LOCK.UPDATE,
    });
    if (!settings) {
      throw apiError(503, 'SETTINGS_NOT_SEEDED', 'Store settings are missing. Run db:seed:init.');
    }
    return settings;
  }

  async getPublic() {
    const settings = await this.get();
    return {
      storeName: settings.storeName,
      tagline: settings.tagline,
      logoUrl: settings.logoUrl,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      storeAddress: settings.storeAddress,
      maxCodAmount: settings.maxCodAmount,
      maxCodItems: settings.maxCodItems,
      freeDeliveryThreshold: settings.freeDeliveryThreshold,
    };
  }

  update(dto: UpdateSettingsDto, actor: Actor): Promise<StoreSetting> {
    return this.sequelize.transaction(async (transaction) => {
      const settings = await this.get(transaction);
      settings.set(definedOnly(dto));
      const changed = settings.changed() as (keyof UpdateSettingsDto)[] | false;
      if (!changed) return settings;
      const before = Object.fromEntries(changed.map((key) => [key, settings.previous(key)]));
      const after = Object.fromEntries(changed.map((key) => [key, settings.get(key)]));
      await settings.save({ transaction });
      await recordAudit(
        actor,
        { action: 'SETTINGS_UPDATE', entityType: 'store_settings', payload: { before, after } },
        transaction,
      );
      return settings;
    });
  }
}
