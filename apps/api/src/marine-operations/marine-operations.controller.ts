import {BadRequestException,Body,Controller,Get,Header,Param,Patch,Post,Query,Req,UseGuards} from '@nestjs/common';
import {AdminGuard} from '../admin/admin.guard';
import {AccessTokenGuard} from '../auth/access-token.guard';
import {MarineAssetType} from './marine-operations.domain';
import {MarineOperationsService} from './marine-operations.service';
import {MarineTripManagementService} from './marine-trip-management.service';
import {MarineRegistrationService} from './marine-registration.service';

@UseGuards(AccessTokenGuard)
@Controller('marine-operations')
export class MarineOperationsController{
 constructor(private readonly marine:MarineOperationsService,private readonly trips:MarineTripManagementService,private readonly registration:MarineRegistrationService){}
 @Get('overview/mine') overview(@Req()req:{auth:{accountId:string}},@Query()query:Record<string,unknown>){if(Object.keys(query).length)throw new BadRequestException('Marine overview only returns your active organizations.');return this.marine.overviewMine(req.auth.accountId)}
 @Get('trips/mine') tripsMine(@Req()req:{auth:{accountId:string}}){return this.trips.list(req.auth.accountId)}
 @Post('trips') createTrip(@Req()req:{auth:{accountId:string}},@Body()body:Record<string,unknown>){return this.trips.save(req.auth.accountId,body)}
 @Patch('trips/:tripId') updateTrip(@Req()req:{auth:{accountId:string}},@Param('tripId')tripId:string,@Body()body:Record<string,unknown>){return this.trips.save(req.auth.accountId,body,tripId)}
 @Get('assets/mine') mine(@Req()req:{auth:{accountId:string}}){return this.marine.listMine(req.auth.accountId)}
 @Post('assets') create(@Req()req:{auth:{accountId:string}},@Body()body:{organizationId:string;name:string;assetType:MarineAssetType;registrationNumber?:string;hullNumber?:string;passengerCapacity?:number}){return this.marine.createOwnedAsset(req.auth.accountId,body)}
 @Post('assets/:assetId/documents') addDocument(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Body()body:{documentType:string;referenceNumber?:string;expiresAt?:string;originalName?:string;mimeType?:string;base64?:string}){return this.marine.addDocument(req.auth.accountId,assetId,body)}
 @Get('assets/:assetId/documents/:documentId/access') documentAccess(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('documentId')documentId:string){return this.marine.documentAccess(req.auth.accountId,assetId,documentId)}
 @Patch('assets/:assetId/documents/:documentId') updateDocument(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('documentId')documentId:string,@Body()body:{referenceNumber?:string;expiresAt?:string}){return this.marine.updateDocument(req.auth.accountId,assetId,documentId,body)}
 @Post('assets/:assetId/maintenance') addMaintenance(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Body()body:{maintenanceType:string;dueAt?:string;notes?:string}){return this.marine.addOwnedMaintenance(req.auth.accountId,assetId,body)}
 @Post('assets/:assetId/maintenance/:recordId/complete') completeMaintenance(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('recordId')recordId:string){return this.marine.completeOwnedMaintenance(req.auth.accountId,assetId,recordId)}
 @Post('assets/:assetId/readiness') readiness(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string){return this.marine.evaluateOwnedReadiness(req.auth.accountId,assetId)}
 @Get('review-centers') centers(){return this.marine.reviewCenters()}
 @Post('assets/:assetId/review-center') bindCenter(@Req() req:{auth:{accountId:string}},@Param('assetId') id:string,@Body() body:{centerId?:string}){return this.marine.bindCenter(req.auth.accountId,id,body?.centerId)}
 @Get('assets/:assetId/crew') boatCrew(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string){return this.marine.boatCrewMine(req.auth.accountId,assetId)}
 @Post('assets/:assetId/crew') registerCrew(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Body()body:unknown){return this.marine.registerBoatCrew(req.auth.accountId,assetId,body)}
 @Patch('assets/:assetId/crew/:memberId') reviseCrewDraft(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.updateBoatCrewDraft(req.auth.accountId,assetId,memberId,body)}
 @Post('assets/:assetId/crew/:memberId/remove') removeCrewDraft(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.removeBoatCrewDraft(req.auth.accountId,assetId,memberId,body)}
 @Post('assets/:assetId/crew/:memberId/documents') uploadCrewDocument(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.addBoatCrewDocument(req.auth.accountId,assetId,memberId,body)}
 @Get('assets/:assetId/crew/:memberId/documents/:documentId/access') crewDocumentAccess(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('memberId')memberId:string,@Param('documentId')documentId:string){return this.marine.boatCrewDocumentAccess(req.auth.accountId,assetId,memberId,documentId)}
 @Post('assets/:assetId/crew/:memberId/submit') submitCrewForReview(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.submitBoatCrewForReview(req.auth.accountId,assetId,memberId,body)}
 @Get('center/crew/pending') centerCrewPending(@Req()req:{auth:{accountId:string}}){return this.marine.pendingBoatCrewCenterReviews(req.auth.accountId)}
 @Post('center/crew/:memberId/decision') centerCrewDecision(@Req()req:{auth:{accountId:string}},@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.centerCrewDecision(req.auth.accountId,memberId,body)}
 @Get('center/crew/:memberId/documents/:documentId/access') centerCrewDocumentAccess(@Req()req:{auth:{accountId:string}},@Param('memberId')memberId:string,@Param('documentId')documentId:string){return this.marine.crewCenterDocumentAccess(req.auth.accountId,memberId,documentId)}
 @Get('operations/crew/pending') operationsCrewPending(@Req()req:{auth:{accountId:string}}){return this.marine.pendingBoatCrewStage(req.auth.accountId,'OPERATIONS')}
 @Post('operations/crew/:memberId/decision') operationsCrewDecision(@Req()req:{auth:{accountId:string}},@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.crewStageDecision(req.auth.accountId,memberId,body,'OPERATIONS')}
 @Get('operations/crew/:memberId/documents/:documentId/access') operationsCrewFile(@Req()req:{auth:{accountId:string}},@Param('memberId')memberId:string,@Param('documentId')documentId:string){return this.marine.crewStageDocumentAccess(req.auth.accountId,memberId,documentId,'OPERATIONS')}
 @UseGuards(AdminGuard)
 @Get('admin/crew/pending') platformCrewPending(@Req()req:{auth:{accountId:string}}){return this.marine.pendingBoatCrewStage(req.auth.accountId,'PLATFORM')}
 @UseGuards(AdminGuard)
 @Post('admin/crew/:memberId/decision') platformCrewDecision(@Req()req:{auth:{accountId:string}},@Param('memberId')memberId:string,@Body()body:unknown){return this.marine.crewStageDecision(req.auth.accountId,memberId,body,'PLATFORM')}
 @UseGuards(AdminGuard)
 @Get('admin/crew/:memberId/documents/:documentId/access') platformCrewFile(@Req()req:{auth:{accountId:string}},@Param('memberId')memberId:string,@Param('documentId')documentId:string){return this.marine.crewStageDocumentAccess(req.auth.accountId,memberId,documentId,'PLATFORM')}
 @Get('center/documents/pending') centerPending(@Req() req:{auth:{accountId:string}}){return this.marine.pendingDocuments(req.auth.accountId,'CENTER')}
 @Get('center/documents/:documentId/access') centerFile(@Req() req:{auth:{accountId:string}},@Param('documentId') id:string){return this.marine.reviewerDocumentAccess(req.auth.accountId,id,'CENTER')}
 @Post('center/documents/:documentId/decision') centerDecision(@Req() req:{auth:{accountId:string}},@Param('documentId') id:string,@Body() body:unknown){return this.marine.decideDocument(req.auth.accountId,id,body,'CENTER')}
 @UseGuards(AdminGuard)
 @Get('admin/documents/:documentId/access') reviewerDocumentAccess(@Req()req:{auth:{accountId:string}},@Param('documentId')documentId:string){return this.marine.reviewerDocumentAccess(req.auth.accountId,documentId)}
 @Get('operations/capability') recommendationCapability(@Req()req:{auth:{accountId:string}}){return this.marine.recommendationCapability(req.auth.accountId)}
 @UseGuards(AdminGuard)
 @Post('admin/recommendation-delegates') delegate(@Req()req:{auth:{accountId:string}},@Body() body:{email?:string;enabled?:boolean}){return this.marine.setRecommendationDelegate(req.auth.accountId,body)}
 @Get('operations/documents/pending') operationsPending(@Req()req:{auth:{accountId:string}}){return this.marine.pendingDocuments(req.auth.accountId,'OPERATIONS')}
 @Get('operations/documents/:documentId/access') operationsFile(@Req()req:{auth:{accountId:string}},@Param('documentId') id:string){return this.marine.reviewerDocumentAccess(req.auth.accountId,id,'OPERATIONS')}
 @Post('operations/documents/:documentId/decision') operationsDecision(@Req()req:{auth:{accountId:string}},@Param('documentId') id:string,@Body() body:unknown){return this.marine.decideDocument(req.auth.accountId,id,body,'OPERATIONS')}
 @UseGuards(AdminGuard)
 @Get('admin/documents/pending') pending(@Req() req:{auth:{accountId:string}}){return this.marine.pendingDocuments(req.auth.accountId,'PLATFORM')}
 @UseGuards(AdminGuard)
 @Post('admin/documents/:documentId/decision') decide(@Req()req:{auth:{accountId:string}},@Param('documentId')documentId:string,@Body()body:unknown){return this.marine.decideDocument(req.auth.accountId,documentId,body)}
 @UseGuards(AdminGuard)
 @Header('Cache-Control','private, no-store')
 @Get('admin/assets/:assetId/registration') registrationView(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string){return this.registration.read(req.auth.accountId,assetId)}
 @UseGuards(AdminGuard)
 @Header('Cache-Control','private, no-store')
 @Post('admin/assets/:assetId/registration') correctRegistration(@Req()req:{auth:{accountId:string}},@Param('assetId')assetId:string,@Body()body:unknown){return this.registration.correct(req.auth.accountId,assetId,body)}
 @UseGuards(AdminGuard)
 @Get('admin/assets/review') reviewAssets(){return this.marine.reviewAssets()}
 @UseGuards(AdminGuard)
 @Post('admin/assets/:assetId/status') decideAsset(@Param('assetId')assetId:string,@Body()body:{status:'ACTIVE'|'SUSPENDED'|'OUT_OF_SERVICE'}){return this.marine.decideAssetStatus(assetId,body.status)}
}
