import { Controller } from '@nestjs/common';
import { ChatService } from './chat.service';

@Controller('admins/conversations')
export class AdminChatController {
  constructor(private readonly chatService: ChatService) {}

  // TODO: Implement admin endpoints
}
