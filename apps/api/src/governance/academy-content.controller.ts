import { Body, Controller, Get, Header, Param, Post, Req, StreamableFile, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AcademyContentService } from './academy-content.service';

type Request = {auth:{accountId:string}};
const privatePdf=(bytes:Buffer)=>new StreamableFile(bytes,{type:'application/pdf',disposition:'attachment; filename="academy-lesson.pdf"'});

@Controller('training/academy')
@UseGuards(AccessTokenGuard)
export class AcademyContentController {
  constructor(private readonly academy:AcademyContentService){}
  @Post('center/offers/:offerId/curricula')
  @Header('Cache-Control','private, no-store')
  draft(@Req() req:Request,@Param('offerId') offerId:string,@Body() body:unknown){return this.academy.draft(req.auth.accountId,offerId,body);}
  @Get('center/offers/:offerId/curricula')
  @Header('Cache-Control','private, no-store')
  list(@Req() req:Request,@Param('offerId') offerId:string){return this.academy.centerList(req.auth.accountId,offerId);}
  @Get('center/curricula/:id')
  @Header('Cache-Control','private, no-store')
  centerPreview(@Req() req:Request,@Param('id') id:string){return this.academy.preview(req.auth.accountId,id,false);}
  @Get('center/curricula/:id/lessons/:lessonId')
  @Header('Cache-Control','private, no-store')
  centerLesson(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return this.academy.previewLesson(req.auth.accountId,id,lessonId,false);}
  @Get('center/curricula/:id/lessons/:lessonId/pdf')
  @Header('Cache-Control','private, no-store')
  async centerPdf(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return privatePdf(await this.academy.previewLesson(req.auth.accountId,id,lessonId,false,true) as Buffer);}
  @Get('review/queue')
  @Header('Cache-Control','private, no-store')
  queue(@Req() req:Request){return this.academy.reviewQueue(req.auth.accountId);}
  @Get('review/curricula/:id')
  @Header('Cache-Control','private, no-store')
  review(@Req() req:Request,@Param('id') id:string){return this.academy.preview(req.auth.accountId,id,true);}
  @Get('review/curricula/:id/lessons/:lessonId')
  @Header('Cache-Control','private, no-store')
  reviewLesson(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return this.academy.previewLesson(req.auth.accountId,id,lessonId,true);}
  @Get('review/curricula/:id/lessons/:lessonId/pdf')
  @Header('Cache-Control','private, no-store')
  async reviewPdf(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return privatePdf(await this.academy.previewLesson(req.auth.accountId,id,lessonId,true,true) as Buffer);}
  @Post('review/curricula/:id/decision')
  @Header('Cache-Control','private, no-store')
  decide(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.academy.decide(req.auth.accountId,id,body);}
  @Post('center/enrollments/:id/binding')
  @Header('Cache-Control','private, no-store')
  bind(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.academy.bind(req.auth.accountId,id,body);}
  @Get('mine/enrollments/:id')
  @Header('Cache-Control','private, no-store')
  student(@Req() req:Request,@Param('id') id:string){return this.academy.studentList(req.auth.accountId,id);}
  @Get('mine/enrollments/:id/lessons/:lessonId')
  @Header('Cache-Control','private, no-store')
  studentLesson(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return this.academy.studentLesson(req.auth.accountId,id,lessonId);}
  @Get('mine/enrollments/:id/lessons/:lessonId/pdf')
  @Header('Cache-Control','private, no-store')
  async studentPdf(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return privatePdf(await this.academy.studentLesson(req.auth.accountId,id,lessonId,true) as Buffer);}
  @Post('mine/enrollments/:id/lessons/:lessonId/acknowledgement')
  @Header('Cache-Control','private, no-store')
  acknowledge(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string,@Body() body:unknown){return this.academy.acknowledge(req.auth.accountId,id,lessonId,body);}
}
