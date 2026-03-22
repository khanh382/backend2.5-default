import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard';
import { WsAdminJwtAuthGuard } from './guards/ws-admin-jwt-auth.guard';

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly chatService: ChatService) {}

  async handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
    // Leave all rooms
    const rooms = Array.from(client.rooms);
    rooms.forEach((room) => {
      if (room !== client.id) {
        client.leave(room);
      }
    });
  }

  // ==================== USER EVENTS ====================

  @SubscribeMessage('user:join:conversation')
  @UseGuards(WsJwtAuthGuard)
  async handleUserJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string },
  ) {
    try {
      const userId = client.data.user.id;
      const conversationId = data.conversation_id;

      // Verify conversation belongs to user
      const conversation = await this.chatService.getConversationById(conversationId);
      if (!conversation || conversation.user_id !== userId) {
        client.emit('error', { message: 'Conversation not found or access denied' });
        return;
      }

      // Join conversation room
      const room = `conversation:${conversationId}`;
      client.join(room);

      // Also join user's personal room for realtime updates
      const userRoom = `user:${userId}`;
      client.join(userRoom);

      client.emit('user:joined', { conversation_id: conversationId });

      // Send recent messages
      const messages = await this.chatService.getMessages(conversationId, 1, 50);
      client.emit('user:messages', {
        conversation_id: conversationId,
        messages: messages.data,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to join conversation' });
    }
  }

  // Auto-join user to their personal room when authenticated
  @SubscribeMessage('user:auto:join')
  @UseGuards(WsJwtAuthGuard)
  async handleUserAutoJoin(@ConnectedSocket() client: Socket) {
    try {
      const userId = client.data.user.id;
      
      // Join user's personal room for realtime updates
      const userRoom = `user:${userId}`;
      client.join(userRoom);

      // Also auto-join conversation room if user has an existing conversation
      // Không tạo conversation mới ở đây, chỉ join nếu đã có conversation với tin nhắn
      const conversations = await this.chatService.getConversationsByUserId(userId, 1, 1);
      if (conversations.data.length > 0 && conversations.data[0]._id) {
        const conversationId = typeof conversations.data[0]._id === 'string' 
          ? conversations.data[0]._id 
          : conversations.data[0]._id.toString();
        const conversationRoom = `conversation:${conversationId}`;
        client.join(conversationRoom);
      }

      client.emit('user:auto:joined', { user_id: userId });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to auto-join' });
    }
  }

  @SubscribeMessage('user:send:message')
  @UseGuards(WsJwtAuthGuard)
  async handleUserSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string; content: string },
  ) {
    try {
      const userId = client.data.user.id;
      const { conversation_id, content } = data;

      // Verify conversation belongs to user
      const conversation = await this.chatService.getConversationById(conversation_id);
      if (!conversation || conversation.user_id !== userId) {
        client.emit('error', { message: 'Conversation not found or access denied' });
        return;
      }

      // Get sender info from socket (đã được cache trong guard)
      const senderInfo = {
        name: client.data.user.name,
        avatar: client.data.user.avatar,
      };

      // Create message
      const message = await this.chatService.createMessage(
        conversation_id,
        'user',
        userId,
        content,
        senderInfo, // Pass sender info để tránh query DB lại
      );

      // Broadcast to all admins in the conversation room
      const room = `conversation:${conversation_id}`;
      this.server.to(room).emit('message:new', {
        conversation_id: conversation_id,
        message: message,
      });

      // Notify all admins about new message
      this.server.to('admin:all').emit('conversation:new_message', {
        conversation_id: conversation_id,
        message: message,
      });

      // Acknowledge to sender
      client.emit('message:sent', {
        conversation_id: conversation_id,
        message: message,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to send message' });
    }
  }

  @SubscribeMessage('user:get:messages')
  @UseGuards(WsJwtAuthGuard)
  async handleUserGetMessages(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string; page?: number; limit?: number },
  ) {
    try {
      const userId = client.data.user.id;
      const { conversation_id, page = 1, limit = 50 } = data;

      // Verify conversation belongs to user
      const conversation = await this.chatService.getConversationById(conversation_id);
      if (!conversation || conversation.user_id !== userId) {
        client.emit('error', { message: 'Conversation not found or access denied' });
        return;
      }

      // Get messages
      const result = await this.chatService.getMessages(conversation_id, page, limit);

      client.emit('user:messages', {
        conversation_id: conversation_id,
        messages: result.data,
        meta: result.meta,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to get messages' });
    }
  }

  @SubscribeMessage('user:create:conversation')
  @UseGuards(WsJwtAuthGuard)
  async handleUserCreateConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { content?: string },
  ) {
    try {
      const userId = client.data.user.id;
      const { content } = data;

      // Chỉ tạo conversation nếu có content (tin nhắn đầu tiên)
      if (!content || !content.trim()) {
        client.emit('error', { message: 'Content is required to create conversation' });
        return;
      }

      // Get or create conversation (1 user = 1 conversation)
      const conversation = await this.chatService.getOrCreateConversation(
        userId,
        content.trim(),
      );

      if (!conversation) {
        client.emit('error', { message: 'Failed to create conversation' });
        return;
      }

      // Nếu có content và conversation vừa được tạo mới, broadcast cho admins
      if (conversation.unread_count > 0) {
        // Notify all admins about new conversation
        this.server.to('admin:all').emit('conversation:new', {
          conversation_id: conversation._id.toString(),
          user_id: userId,
        });
      }

      client.emit('conversation:created', {
        conversation_id: conversation._id.toString(),
        user_id: conversation.user_id,
        unread_count: conversation.unread_count,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to create conversation' });
    }
  }

  @SubscribeMessage('user:get:conversations')
  @UseGuards(WsJwtAuthGuard)
  async handleUserGetConversations(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { page?: number; limit?: number },
  ) {
    try {
      const userId = client.data.user.id;
      const { page = 1, limit = 20 } = data;

      const result = await this.chatService.getConversationsByUserId(userId, page, limit);

      client.emit('user:conversations', {
        conversations: result.data,
        meta: result.meta,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to get conversations' });
    }
  }

  @SubscribeMessage('user:mark:read')
  @UseGuards(WsJwtAuthGuard)
  async handleUserMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string; message_id?: string; mark_all?: boolean },
  ) {
    try {
      const userId = client.data.user.id;
      const { conversation_id, message_id, mark_all } = data;

      // Verify conversation belongs to user
      const conversation = await this.chatService.getConversationById(conversation_id);
      if (!conversation || conversation.user_id !== userId) {
        client.emit('error', { message: 'Conversation not found or access denied' });
        return;
      }

      if (mark_all) {
        // Mark all messages as read
        const result = await this.chatService.markAllAsRead(conversation_id, 'user');
        client.emit('messages:marked:read', {
          conversation_id: conversation_id,
          marked_count: result.marked_count,
          unread_count: result.unread_count,
          user_unread_count: result.user_unread_count, // Thêm user_unread_count vào response
        });
        
        // Notify all admins that user has marked messages as read
        this.server.to('admin:all').emit('messages:marked:read', {
          conversation_id: conversation_id,
          marked_count: result.marked_count,
          unread_count: result.unread_count,
        });
      } else if (message_id) {
        // Mark single message as read
        const message = await this.chatService.markAsRead(conversation_id, message_id, 'user');
        client.emit('message:marked:read', {
          conversation_id: conversation_id,
          message_id: message_id,
        });
        
        // Notify all admins that user has marked a message as read
        this.server.to('admin:all').emit('message:marked:read', {
          conversation_id: conversation_id,
          message_id: message_id,
        });
      } else {
        client.emit('error', { message: 'message_id or mark_all is required' });
      }
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to mark as read' });
    }
  }

  // ==================== ADMIN EVENTS ====================

  @SubscribeMessage('admin:join:all')
  @UseGuards(WsAdminJwtAuthGuard)
  async handleAdminJoinAll(@ConnectedSocket() client: Socket) {
    try {
      client.join('admin:all');
      client.emit('admin:joined:all');
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to join admin room' });
    }
  }

  @SubscribeMessage('admin:join:conversation')
  @UseGuards(WsAdminJwtAuthGuard)
  async handleAdminJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string },
  ) {
    try {
      const conversationId = data.conversation_id;

      // Verify conversation exists
      const conversation = await this.chatService.getConversationById(conversationId);
      if (!conversation) {
        client.emit('error', { message: 'Conversation not found' });
        return;
      }

      // Join conversation room
      const room = `conversation:${conversationId}`;
      client.join(room);

      client.emit('admin:joined', { conversation_id: conversationId });

      // Send recent messages
      const messages = await this.chatService.getMessages(conversationId, 1, 50);
      client.emit('admin:messages', {
        conversation_id: conversationId,
        messages: messages.data,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to join conversation' });
    }
  }

  @SubscribeMessage('admin:send:message')
  @UseGuards(WsAdminJwtAuthGuard)
  async handleAdminSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string; content: string },
  ) {
    try {
      const adminId = client.data.user.id;
      const { conversation_id, content } = data;

      // Verify conversation exists
      const conversation = await this.chatService.getConversationById(conversation_id);
      if (!conversation) {
        client.emit('error', { message: 'Conversation not found' });
        return;
      }

      // Get sender info from socket (đã được cache trong guard)
      const senderInfo = {
        name: client.data.user.name,
        avatar: client.data.user.avatar,
      };

      // Create message
      const message = await this.chatService.createMessage(
        conversation_id,
        'admin',
        adminId,
        content,
        senderInfo, // Pass sender info để tránh query DB lại
      );

      // Emit to user's personal room (user auto-joins this room on connect)
      // This ensures user always receives the message for realtime unread count updates
      const userRoom = `user:${conversation.user_id}`;
      this.server.to(userRoom).emit('message:new', {
        conversation_id: conversation_id,
        message: message,
      });

      // Also broadcast to conversation room for admins and users who are actively viewing the conversation
      const room = `conversation:${conversation_id}`;
      this.server.to(room).emit('message:new', {
        conversation_id: conversation_id,
        message: message,
      });

      // Acknowledge to sender
      client.emit('message:sent', {
        conversation_id: conversation_id,
        message: message,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to send message' });
    }
  }

  @SubscribeMessage('admin:get:messages')
  @UseGuards(WsAdminJwtAuthGuard)
  async handleAdminGetMessages(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string; page?: number; limit?: number },
  ) {
    try {
      const { conversation_id, page = 1, limit = 50 } = data;

      // Verify conversation exists
      const conversation = await this.chatService.getConversationById(conversation_id);
      if (!conversation) {
        client.emit('error', { message: 'Conversation not found' });
        return;
      }

      // Get messages
      const result = await this.chatService.getMessages(conversation_id, page, limit);

      client.emit('admin:messages', {
        conversation_id: conversation_id,
        messages: result.data,
        meta: result.meta,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to get messages' });
    }
  }

  @SubscribeMessage('admin:get:conversations')
  @UseGuards(WsAdminJwtAuthGuard)
  async handleAdminGetConversations(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { page?: number; limit?: number; filter?: 'all' | 'unread' | 'recent' },
  ) {
    try {
      const { page = 1, limit = 50, filter = 'all' } = data;

      const result = await this.chatService.getAllConversations(page, limit, filter);

      client.emit('admin:conversations', {
        conversations: result.data,
        meta: result.meta,
      });
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to get conversations' });
    }
  }

  @SubscribeMessage('admin:mark:read')
  @UseGuards(WsAdminJwtAuthGuard)
  async handleAdminMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversation_id: string; message_id?: string; mark_all?: boolean },
  ) {
    try {
      const { conversation_id, message_id, mark_all } = data;

      // Verify conversation exists
      const conversation = await this.chatService.getConversationById(conversation_id);
      if (!conversation) {
        client.emit('error', { message: 'Conversation not found' });
        return;
      }

      if (mark_all) {
        // Mark all messages as read
        const result = await this.chatService.markAllAsRead(conversation_id, 'admin');
        client.emit('messages:marked:read', {
          conversation_id: conversation_id,
          marked_count: result.marked_count,
          unread_count: result.unread_count,
        });
      } else if (message_id) {
        // Mark single message as read
        const message = await this.chatService.markAsRead(conversation_id, message_id, 'admin');
        client.emit('message:marked:read', {
          conversation_id: conversation_id,
          message_id: message_id,
        });
      } else {
        client.emit('error', { message: 'message_id or mark_all is required' });
      }
    } catch (error) {
      client.emit('error', { message: error.message || 'Failed to mark as read' });
    }
  }
}
