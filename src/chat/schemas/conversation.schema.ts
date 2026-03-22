import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ConversationDocument = Conversation & Document;

@Schema({ timestamps: true })
export class Conversation {
  @Prop({ required: true, index: true })
  user_id: number;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  unread_count: number;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);

// Indexes
ConversationSchema.index({ user_id: 1, updatedAt: -1 });
ConversationSchema.index({ updatedAt: -1 });
ConversationSchema.index({ unread_count: 1, updatedAt: -1 });
