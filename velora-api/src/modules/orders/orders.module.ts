import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { CouponsModule } from '../coupons/coupons.module';
import { DeliveryModule } from '../delivery/delivery.module';
import { InventoryModule } from '../inventory/inventory.module';
import { MailModule } from '../mail/mail.module';
import { SettingsModule } from '../settings/settings.module';
import { OrderNotificationsService } from './order-notifications.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [CartModule, CouponsModule, DeliveryModule, InventoryModule, MailModule, SettingsModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderNotificationsService],
})
export class OrdersModule {}
