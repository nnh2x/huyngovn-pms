import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  CreateCommentDto,
  ListAssignmentsQueryDto,
  ReviewDto,
  SaveDraftDto,
  SubmitResponseDto,
} from './dto/information-survey.dto';
import { InformationAttachmentsService } from './services/information-attachments.service';
import { InformationResponsesService } from './services/information-responses.service';
import { InformationReviewsService } from './services/information-reviews.service';

@ApiTags('information-survey-responses')
@ApiBearerAuth()
@Controller('information-survey')
@Roles('buyer', 'supplier', 'platform_admin')
export class InformationResponsesController {
  constructor(
    private readonly responses: InformationResponsesService,
    private readonly attachments: InformationAttachmentsService,
    private readonly reviews: InformationReviewsService,
  ) {}

  @Get('my-assignments/counts')
  myAssignmentCounts(@CurrentUser() user: RequestUser) {
    return this.responses.myAssignmentCounts(user);
  }

  @Get('my-assignments')
  myAssignments(
    @CurrentUser() user: RequestUser,
    @Query() query: ListAssignmentsQueryDto,
  ) {
    return this.responses.myAssignments(user, query);
  }

  @Get('my-assignments/:id')
  getMyAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.responses.getMyAssignment(id, user);
  }

  @Put('my-assignments/:id/draft')
  saveDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveDraftDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.responses.saveDraft(id, dto, user);
  }

  @Post('my-assignments/:id/submit')
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitResponseDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.responses.submit(id, dto, user);
  }

  @Get('my-assignments/:id/history')
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.responses.getHistory(id, user);
  }

  @Post('my-assignments/:id/attachments')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  uploadAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('fieldKey') fieldKey: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachments.uploadForAssignment(id, fieldKey, file, user);
  }

  @Post('request-attachments/upload')
  @Roles('buyer', 'platform_admin')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  uploadSupportingAttachment(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachments.uploadSupportingFile(file, user);
  }

  @Get('request-attachments/download')
  async downloadSupportingAttachment(
    @Query('requestId', ParseUUIDPipe) requestId: string,
    @Query('index', ParseIntPipe) index: number,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, mimeType, filename } =
      await this.attachments.downloadSupportingFile(requestId, index, user);
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename.replace(/"/g, '')}"`,
    );
    return stream;
  }

  @Delete('attachments/:attachmentId')
  removeAttachmentById(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachments.remove(attachmentId, user);
  }

  @Delete('my-assignments/:id/attachments/:attachmentId')
  removeAttachment(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.attachments.remove(attachmentId, user);
  }

  @Get('field-guides/download')
  async downloadFieldGuide(
    @Query('requestId', new ParseUUIDPipe({ optional: true }))
    requestId: string | undefined,
    @Query('quotationId', new ParseUUIDPipe({ optional: true }))
    quotationId: string | undefined,
    @Query('rfqLineRequirementId') rfqLineRequirementId: string | undefined,
    @Query('fieldKey') fieldKey: string | undefined,
    @Query('index', ParseIntPipe) index: number,
    @Query('storageKey') storageKey: string | undefined,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, mimeType, filename } =
      await this.attachments.downloadFieldGuide(
        {
          requestId,
          quotationId,
          rfqLineRequirementId,
          fieldKey,
          index,
          storageKey,
        },
        user,
      );
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename.replace(/"/g, '')}"`,
    );
    return stream;
  }

  @Get('attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, mimeType, filename } = await this.attachments.download(
      attachmentId,
      user,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename.replace(/"/g, '')}"`,
    );
    return stream;
  }

  @Get('responses/:responseId')
  getResponse(
    @Param('responseId', ParseUUIDPipe) responseId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.responses.getResponseForReview(responseId, user);
  }

  @Post('responses/:responseId/review')
  @Roles('buyer', 'platform_admin')
  review(
    @Param('responseId', ParseUUIDPipe) responseId: string,
    @Body() dto: ReviewDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reviews.review(responseId, dto, user);
  }

  @Post('responses/:responseId/comments')
  addComment(
    @Param('responseId', ParseUUIDPipe) responseId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reviews.addComment(responseId, dto, user);
  }
}
