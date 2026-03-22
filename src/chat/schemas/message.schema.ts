import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type MessageDocument = Message & Document;

@Schema({ timestamps: true })
export class Message {
  @Prop({ type: Types.ObjectId, ref: 'Conversation', required: true, index: true })
  conversation_id: Types.ObjectId;

  @Prop({ 
    type: String, 
    enum: ['user', 'admin'],
    required: true,
    index: true
  })
  sender_type: 'user' | 'admin';

  @Prop({ required: true, index: true })
  sender_id: number;

  @Prop({
    type: {
      name: String,
      avatar: String
    },
    required: true
  })
  sender_info: {
    name: string;
    avatar?: string;
  };

  @Prop({ required: true, maxlength: 5000 })
  content: string;

  @Prop({ type: Boolean, required: true, default: false })
  is_read: boolean;
}

export const MessageSchema = SchemaFactory.createForClass(Message);

// Indexes
MessageSchema.index({ conversation_id: 1, createdAt: -1 });
MessageSchema.index({ conversation_id: 1, is_read: 1, createdAt: -1 });
MessageSchema.index({ sender_type: 1, sender_id: 1, createdAt: -1 });
