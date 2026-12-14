import { Module } from '@nestjs/common';
import { CartModule } from '../cart/cart.module';
import { CouponsModule } from '../coupons/coupons.module';
import { DeliveryModule } from '../delivery/delivery.module';
import { InventoryModule } from '../inventory/inventory.module';
import { MailModule } from '../mail/mail.module';
import { SettingsModule } from '../settings/settings.module';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminOrdersService } from './admin-orders.service';
import { CustomerOrdersService } from './customer-orders.service';
import { OrderNotificationsService } from './order-notifications.service';
import { OrderStatusService } from './order-status.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [CartModule, CouponsModule, DeliveryModule, InventoryModule, MailModule, SettingsModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [
    OrdersService,
    CustomerOrdersService,
    AdminOrdersService,
    OrderStatusService,
    OrderNotificationsService,
  ],
})
export class OrdersModule {}
