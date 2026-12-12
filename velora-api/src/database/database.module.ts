import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { models } from './models';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        dialect: 'mysql',
        host: config.getOrThrow<string>('DB_HOST'),
        port: Number(config.get<string>('DB_PORT') ?? 3306),
        database: config.getOrThrow<string>('DB_NAME'),
        username: config.getOrThrow<string>('DB_USER'),
        password: config.getOrThrow<string>('DB_PASS'),
        timezone: '+00:00',
        define: { underscored: true, charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
        pool: { max: 10, min: 2, acquire: 30000, idle: 10000 },
        logging: false,
        dialectOptions: { decimalNumbers: true }, // DECIMAL(10,2) fits a JS number exactly
        synchronize: false, // schema changes go through migrations only
        models,
      }),
    }),
  ],
})
export class DatabaseModule {}
