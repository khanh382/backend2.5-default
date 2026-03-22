import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { databaseConfig } from './config/database.config';
import { mongodbConfig } from './config/mongodb.config';
import { appConfig } from './config/app.config';  // Import file config
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RpcRateLimitModule } from './common/rpc-rate-limit.module';
import { SettingsModule } from './settings/settings.module';
import { WalletsModule } from './wallets/wallets.module';
import { SystemsModule } from './systems/systems.module';
import { UsersModule } from './users/users.module';
import { AdminsModule } from './admins/admins.module';
import { ChatModule } from './chat/chat.module';
import { SuperAdminModule } from './super-admin/super-admin.module';


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    RpcRateLimitModule,
    TypeOrmModule.forRootAsync({
      useFactory: (configService: ConfigService) => databaseConfig(configService),
      inject: [ConfigService],
    }),
    MongooseModule.forRootAsync({
      useFactory: (configService: ConfigService) => mongodbConfig(configService),
      inject: [ConfigService],
    }),
    SystemsModule,
    UsersModule,
    SettingsModule,
    WalletsModule,
    AdminsModule,
    ChatModule,
    SuperAdminModule,
  ],
  controllers: [AppController], // Các controller của ứng dụng
  providers: [AppService]
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    appConfig(consumer);  // Sử dụng cấu hình từ app.config.ts
  }
}
