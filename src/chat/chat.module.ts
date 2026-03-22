import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatController } from './chat.controller';
import { AdminChatController } from './admin-chat.controller';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { Conversation, ConversationSchema } from './schemas/conversation.schema';
import { Message, MessageSchema } from './schemas/message.schema';
import { User } from '../users/entities/user.entity';
import { Admin } from '../admins/entities/admin.entity';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard';
import { WsAdminJwtAuthGuard } from './guards/ws-admin-jwt-auth.guard';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
    ]),
    TypeOrmModule.forFeature([User, Admin]),
    JwtModule,
  ],
  controllers: [ChatController, AdminChatController],
  providers: [ChatService, ChatGateway, WsJwtAuthGuard, WsAdminJwtAuthGuard],
  exports: [ChatService],
})
export class ChatModule {}
