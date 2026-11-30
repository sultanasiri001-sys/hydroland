import { Body, Controller, Get, Header, Param, Post, Query, Req, StreamableFile, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AcademyMediaService } from './academy-media.service';
type Request={auth:{accountId:string}};
const file=(row:{bytes:Buffer;mimeType:string;originalName:string})=>new StreamableFile(row.bytes,{
  type:row.mimeType,disposition:"attachment; filename*=UTF-8''"+encodeURIComponent(row.originalName)});
@Controller('training/academy')
@UseGuards(AccessTokenGuard)
export class AcademyMediaController{
  constructor(private readonly media:AcademyMediaService){}
  @Get('media') @Header('Cache-Control','private, no-store')
  list(@Req() req:Request,@Query() query:Record<string,unknown>){return this.media.list(req.auth.accountId,query);}
  @Post('media') @Header('Cache-Control','private, no-store')
  upload(@Req() req:Request,@Body() body:unknown){return this.media.upload(req.auth.accountId,body);}
  @Post('media/:id/decision') @Header('Cache-Control','private, no-store')
  decide(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.media.decision(req.auth.accountId,id,body);}
  @Get('media/:id/preview') @Header('Cache-Control','private, no-store') @Header('X-Content-Type-Options','nosniff')
  async preview(@Req() req:Request,@Param('id') id:string){return file(await this.media.preview(req.auth.accountId,id));}
  @Get('mine/enrollments/:id/lessons/:lessonId/media') @Header('Cache-Control','private, no-store') @Header('X-Content-Type-Options','nosniff')
  async learner(@Req() req:Request,@Param('id') id:string,@Param('lessonId') lessonId:string){return file(await this.media.learner(req.auth.accountId,id,lessonId));}
}
