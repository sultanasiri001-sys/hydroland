import {Body,Controller,Get,Header,Headers,HttpCode,Param,Post,Query,Req,UseGuards} from '@nestjs/common';
import {AccessTokenGuard} from '../auth/access-token.guard';
import {AcademyLiveService} from './academy-live.service';
type Auth={auth:{accountId:string}};

@Controller('training/academy/live')
@UseGuards(AccessTokenGuard)
export class AcademyLiveController {
  constructor(private readonly live:AcademyLiveService){}
  @Get('configuration') @Header('Cache-Control','private, no-store') configuration(){return this.live.configuration();}
  @Get('manageable-sessions') @Header('Cache-Control','private, no-store') manageable(@Req() req:Auth,@Query() query:Record<string,unknown>){return this.live.manageable(req.auth.accountId,query);}
  @Get('enrollments/:id/sessions') @Header('Cache-Control','private, no-store') sessions(@Req() req:Auth,@Param('id') id:string){return this.live.sessions(req.auth.accountId,id);}
  @Get('sessions/:id') @Header('Cache-Control','private, no-store') get(@Req() req:Auth,@Param('id') id:string){return this.live.get(req.auth.accountId,id);}
  @Post('sessions/:id/plan') @Header('Cache-Control','private, no-store') plan(@Req() req:Auth,@Param('id') id:string,@Body() body:unknown){return this.live.plan(req.auth.accountId,id,body);}
  @Post('classes/:id/provision') @Header('Cache-Control','private, no-store') provision(@Req() req:Auth,@Param('id') id:string,@Body() body:unknown){return this.live.operate(req.auth.accountId,id,'CREATE',body);}
  @Post('classes/:id/sync') @Header('Cache-Control','private, no-store') sync(@Req() req:Auth,@Param('id') id:string,@Body() body:unknown){return this.live.operate(req.auth.accountId,id,'SYNC',body);}
  @Post('classes/:id/cancel') @Header('Cache-Control','private, no-store') cancel(@Req() req:Auth,@Param('id') id:string,@Body() body:unknown){return this.live.operate(req.auth.accountId,id,'CANCEL',body);}
  @Post('classes/:id/reconcile') @Header('Cache-Control','private, no-store') reconcile(@Req() req:Auth,@Param('id') id:string,@Body() body:unknown){return this.live.reconcile(req.auth.accountId,id,body);}
  @Get('classes/:id/join') @Header('Cache-Control','private, no-store') join(@Req() req:Auth,@Param('id') id:string){return this.live.join(req.auth.accountId,id);}
}

@Controller('training/academy/live/zoom')
export class AcademyZoomWebhookController {
  constructor(private readonly live:AcademyLiveService){}
  @Post('webhook') @HttpCode(200) @Header('Cache-Control','no-store') webhook(@Req() req:{rawBody?:Buffer},@Headers() headers:Record<string,string|string[]|undefined>,@Body() body:unknown){return this.live.webhook(req.rawBody,headers,body);}
}
