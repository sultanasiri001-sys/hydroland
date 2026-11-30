import { Body, Controller, Get, Header, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AcademyCatalogService } from './academy-catalog.service';
type Request={auth:{accountId:string}};
@Controller('training/academy')
@UseGuards(AccessTokenGuard)
export class AcademyCatalogController {
 constructor(private readonly catalog:AcademyCatalogService){}
 @Get('admin/catalog') @Header('Cache-Control','private, no-store') list(@Req() r:Request){return this.catalog.list(r.auth.accountId);}
 @Get('admin/centers') @Header('Cache-Control','private, no-store') centers(@Req() r:Request){return this.catalog.centers(r.auth.accountId);}
 @Get('admin/offers') @Header('Cache-Control','private, no-store') offers(@Req() r:Request){return this.catalog.offers(r.auth.accountId);}
 @Get('admin/enrollments') @Header('Cache-Control','private, no-store') enrollments(@Req() r:Request,@Query('offerId') offerId:unknown){return this.catalog.enrollments(r.auth.accountId,offerId);}
 @Get('admin/catalog/:id/history') @Header('Cache-Control','private, no-store') history(@Req() r:Request,@Param('id') id:string){return this.catalog.history(r.auth.accountId,id);}
 @Post('admin/catalog') @Header('Cache-Control','private, no-store') create(@Req() r:Request,@Body() b:unknown){return this.catalog.create(r.auth.accountId,b);}
 @Patch('admin/catalog/:id') @Header('Cache-Control','private, no-store') edit(@Req() r:Request,@Param('id') id:string,@Body() b:unknown){return this.catalog.edit(r.auth.accountId,id,b);}
 @Post('admin/catalog/:id/decision') @Header('Cache-Control','private, no-store') decide(@Req() r:Request,@Param('id') id:string,@Body() b:unknown){return this.catalog.decide(r.auth.accountId,id,b);}
 @Post('admin/catalog/:id/offer') @Header('Cache-Control','private, no-store') offer(@Req() r:Request,@Param('id') id:string,@Body() b:unknown){return this.catalog.provisionOffer(r.auth.accountId,id,b);}
 @Post('admin/catalog/:id/offer-status') @Header('Cache-Control','private, no-store') offerStatus(@Req() r:Request,@Param('id') id:string,@Body() b:unknown){return this.catalog.offerStatus(r.auth.accountId,id,b);}
 @Get('center/catalog') @Header('Cache-Control','private, no-store') centerCatalog(@Req() r:Request){return this.catalog.centerCatalog(r.auth.accountId);}
 @Get('center/enrollments') @Header('Cache-Control','private, no-store') centerEnrollments(@Req() r:Request,@Query('offerId') offerId:unknown){return this.catalog.centerEnrollments(r.auth.accountId,offerId);}
 @Get('mine/catalog') @Header('Cache-Control','private, no-store') mine(@Req() r:Request){return this.catalog.mine(r.auth.accountId);}
}
