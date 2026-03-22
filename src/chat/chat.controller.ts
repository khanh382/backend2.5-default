import { Controller } from '@nestjs/common';
import { ChatService } from './chat.service';

@Controller('conversations')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  // TODO: Implement user endpoints
}
