import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { Types } from 'mongoose';
import { Conversation, ConversationDocument } from './schemas/conversation.schema';
import { Message, MessageDocument } from './schemas/message.schema';
import { User } from '../users/entities/user.entity';
import { Admin } from '../admins/entities/admin.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Conversation.name)
    private conversationModel: Model<ConversationDocument>,
    @InjectModel(Message.name)
    private messageModel: Model<MessageDocument>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Admin)
    private adminRepository: Repository<Admin>,
  ) {}

  // Get sender info (user or admin)
  private async getSenderInfo(senderType: 'user' | 'admin', senderId: number) {
    if (senderType === 'user') {
      const user = await this.userRepository.findOne({
        where: { uid: senderId },
        select: ['ufulllname', 'uavatar'],
      });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      return {
        name: user.ufulllname || user.uname || 'User',
        avatar: user.uavatar || null,
      };
    } else {
      const admin = await this.adminRepository.findOne({
        where: { admin_id: senderId },
        select: ['admin_fullname', 'admin_avatar'],
      });
      if (!admin) {
        throw new NotFoundException('Admin not found');
      }
      return {
        name: admin.admin_fullname || 'Admin',
        avatar: admin.admin_avatar || null,
      };
    }
  }

  // Get conversation by ID
  async getConversationById(conversationId: string): Promise<ConversationDocument | null> {
    if (!Types.ObjectId.isValid(conversationId)) {
      return null;
    }
    return this.conversationModel.findById(conversationId).exec();
  }

  // Create conversation
  async createConversation(userId: number, initialMessage: string) {
    // Create conversation
    const conversation = new this.conversationModel({
      user_id: userId,
      unread_count: 0,
    });
    await conversation.save();

    // Get sender info
    const senderInfo = await this.getSenderInfo('user', userId);

    // Create first message
    const message = new this.messageModel({
      conversation_id: conversation._id,
      sender_type: 'user',
      sender_id: userId,
      sender_info: senderInfo,
      content: initialMessage,
      is_read: false,
    });
    await message.save();

    // Update conversation unread_count (admin chưa đọc)
    conversation.unread_count = 1;
    await conversation.save();

    return { conversation, message };
  }

  // Create message
  async createMessage(
    conversationId: string,
    senderType: 'user' | 'admin',
    senderId: number,
    content: string,
    senderInfo?: { name: string; avatar?: string | null }, // Optional: nếu có sẵn từ socket thì dùng luôn
  ) {
    // Verify conversation exists
    const conversation = await this.getConversationById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // Get sender info (nếu chưa có thì query từ DB)
    const finalSenderInfo = senderInfo || await this.getSenderInfo(senderType, senderId);

    // Create message
    const message = new this.messageModel({
      conversation_id: new Types.ObjectId(conversationId),
      sender_type: senderType,
      sender_id: senderId,
      sender_info: finalSenderInfo,
      content,
      is_read: false,
    });
    await message.save();

    // Update conversation unread_count
    // unread_count đại diện cho số tin nhắn chưa đọc của ADMIN (tin nhắn của user mà admin chưa đọc)
    // Chỉ tăng unread_count khi user gửi tin nhắn (admin chưa đọc)
    // Không tăng khi admin gửi tin nhắn (vì admin đã thấy tin nhắn của chính mình)
    if (senderType === 'user') {
      conversation.unread_count += 1;
      await conversation.save();
    }
    // Nếu admin gửi tin nhắn, không tăng unread_count vì admin đã thấy tin nhắn của chính mình
    // User sẽ thấy tin nhắn ngay trong chat, không cần unread_count

    return message;
  }

  // Get messages with pagination
  async getMessages(
    conversationId: string,
    page: number = 1,
    limit: number = 50,
  ): Promise<{
    data: any[];
    meta: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
    };
  }> {
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Invalid conversation ID');
    }

    const skip = (page - 1) * limit;
    const safeLimit = Math.min(Math.max(limit, 1), 100);

    const [data, total] = await Promise.all([
      this.messageModel
        .find({ conversation_id: new Types.ObjectId(conversationId) })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean()
        .exec(),
      this.messageModel
        .countDocuments({ conversation_id: new Types.ObjectId(conversationId) })
        .exec(),
    ]);

    // Reverse để hiển thị từ cũ đến mới
    return {
      data: data.reverse(),
      meta: {
        page,
        limit: safeLimit,
        total,
        total_pages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  // Get or create conversation for user (1 user = 1 conversation)
  // Chỉ tạo conversation mới nếu có initialMessage
  async getOrCreateConversation(userId: number, initialMessage?: string) {
    // Tìm conversation của user (lấy conversation mới nhất nếu có nhiều)
    let conversation = await this.conversationModel
      .findOne({ user_id: userId })
      .sort({ updatedAt: -1 })
      .exec();

    // Nếu chưa có conversation và có initialMessage thì tạo mới
    if (!conversation) {
      if (!initialMessage) {
        // Không tạo conversation nếu không có tin nhắn đầu tiên
        return null;
      }

      conversation = new this.conversationModel({
        user_id: userId,
        unread_count: 0,
      });
      await conversation.save();

      // Tạo tin nhắn đầu tiên
      const senderInfo = await this.getSenderInfo('user', userId);
      const message = new this.messageModel({
        conversation_id: conversation._id,
        sender_type: 'user',
        sender_id: userId,
        sender_info: senderInfo,
        content: initialMessage,
        is_read: false,
      });
      await message.save();
      conversation.unread_count = 1;
      await conversation.save();
    }

    return conversation;
  }

  // Get conversations by user ID
  async getConversationsByUserId(
    userId: number,
    page: number = 1,
    limit: number = 20,
  ): Promise<{
    data: any[];
    meta: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
    };
  }> {
    const skip = (page - 1) * limit;
    const safeLimit = Math.min(Math.max(limit, 1), 100);

    const [conversations, total] = await Promise.all([
      this.conversationModel
        .find({ user_id: userId })
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean()
        .exec(),
      this.conversationModel.countDocuments({ user_id: userId }).exec(),
    ]);

    // Lấy tin nhắn cuối cùng và đếm số tin nhắn chưa đọc của admin cho mỗi conversation
    const conversationsWithLastMessage = await Promise.all(
      conversations.map(async (conv) => {
        const conversationId = typeof conv._id === 'string' ? conv._id : conv._id.toString();
        const [lastMessage, userUnreadCount] = await Promise.all([
          this.messageModel
            .findOne({ conversation_id: new Types.ObjectId(conversationId) })
            .sort({ createdAt: -1 })
            .lean()
            .exec(),
          // Đếm số tin nhắn của admin mà user chưa đọc
          this.messageModel
            .countDocuments({
              conversation_id: new Types.ObjectId(conversationId),
              sender_type: 'admin',
              is_read: false,
            })
            .exec(),
        ]);

        return {
          ...conv,
          last_message: lastMessage || null,
          // user_unread_count: số tin nhắn của admin mà user chưa đọc
          // unread_count: số tin nhắn của user mà admin chưa đọc (giữ nguyên cho admin)
          user_unread_count: userUnreadCount,
        };
      }),
    );

    return {
      data: conversationsWithLastMessage,
      meta: {
        page,
        limit: safeLimit,
        total,
        total_pages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  // Get all conversations (for admin)
  async getAllConversations(
    page: number = 1,
    limit: number = 50,
    filter?: 'all' | 'unread' | 'recent',
  ): Promise<{
    data: any[];
    meta: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
    };
  }> {
    const skip = (page - 1) * limit;
    const safeLimit = Math.min(Math.max(limit, 1), 100);

    // Build query
    const query: any = {};
    if (filter === 'unread') {
      query.unread_count = { $gt: 0 };
    }

    const [conversations, total] = await Promise.all([
      this.conversationModel
        .find(query)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean()
        .exec(),
      this.conversationModel.countDocuments(query).exec(),
    ]);

    // Lấy tin nhắn cuối cùng và user info cho mỗi conversation
    const conversationsWithDetails = await Promise.all(
      conversations.map(async (conv) => {
        const conversationId = typeof conv._id === 'string' ? conv._id : conv._id.toString();
        const [lastMessage, user] = await Promise.all([
          this.messageModel
            .findOne({ conversation_id: new Types.ObjectId(conversationId) })
            .sort({ createdAt: -1 })
            .lean()
            .exec(),
          this.userRepository.findOne({
            where: { uid: conv.user_id },
            select: ['uid', 'uname', 'ufulllname', 'uavatar'],
          }),
        ]);

        return {
          ...conv,
          last_message: lastMessage || null,
          user_info: user
            ? {
                id: user.uid,
                name: user.ufulllname || user.uname || 'User',
                avatar: user.uavatar || null,
              }
            : null,
        };
      }),
    );

    // Filter out conversations without messages (chỉ hiển thị conversation có tin nhắn)
    const conversationsWithMessages = conversationsWithDetails.filter(
      (conv) => conv.last_message !== null,
    );

    return {
      data: conversationsWithMessages,
      meta: {
        page,
        limit: safeLimit,
        total: conversationsWithMessages.length, // Update total to reflect filtered count
        total_pages: Math.ceil(conversationsWithMessages.length / safeLimit) || 1,
      },
    };
  }

  // Mark all messages as read in a conversation
  async markAllAsRead(conversationId: string, readerType: 'user' | 'admin') {
    if (!Types.ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Invalid conversation ID');
    }

    // Update all unread messages in conversation
    const result = await this.messageModel
      .updateMany(
        {
          conversation_id: new Types.ObjectId(conversationId),
          is_read: false,
          // Chỉ mark read những tin nhắn không phải của reader
          sender_type: readerType === 'user' ? 'admin' : 'user',
        },
        { $set: { is_read: true } },
      )
      .exec();

    // Update conversation unread_count
    const conversation = await this.getConversationById(conversationId);
    if (conversation) {
      conversation.unread_count = Math.max(0, conversation.unread_count - result.modifiedCount);
      await conversation.save();
    }

    // Tính user_unread_count sau khi mark as read (cho user frontend)
    const userUnreadCount = await this.messageModel
      .countDocuments({
        conversation_id: new Types.ObjectId(conversationId),
        sender_type: 'admin',
        is_read: false,
      })
      .exec();

    return {
      conversation_id: conversationId,
      marked_count: result.modifiedCount,
      unread_count: conversation?.unread_count || 0,
      user_unread_count: userUnreadCount, // Số tin nhắn của admin mà user chưa đọc
    };
  }

  // Mark message as read
  async markAsRead(conversationId: string, messageId: string, readerType: 'user' | 'admin') {
    if (!Types.ObjectId.isValid(conversationId) || !Types.ObjectId.isValid(messageId)) {
      throw new NotFoundException('Invalid ID');
    }

    const message = await this.messageModel.findById(messageId).exec();
    if (!message || message.conversation_id.toString() !== conversationId) {
      throw new NotFoundException('Message not found');
    }

    // Update message
    message.is_read = true;
    await message.save();

    // Update conversation unread_count
    const conversation = await this.getConversationById(conversationId);
    if (conversation && conversation.unread_count > 0) {
      conversation.unread_count -= 1;
      await conversation.save();
    }

    return message;
  }
}
