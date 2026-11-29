import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { AiChatDto } from './dto/ai-chat.dto';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('chat')
  @HttpCode(200)
  async chat(@Body() body: AiChatDto): Promise<{ answer: string }> {
    return { answer: await this.ai.chat(body.messages) };
  }
}
