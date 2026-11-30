import { Body, Controller, Get, Header, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AcademyAssessmentService } from './academy-assessment.service';

type Request={auth:{accountId:string}};
@Controller('training/academy/assessments')
@UseGuards(AccessTokenGuard)
export class AcademyAssessmentController {
  constructor(private readonly assessment:AcademyAssessmentService){}
  @Get('centers/:centerId/questions') @Header('Cache-Control','private, no-store')
  questions(@Req() req:Request,@Param('centerId') centerId:string,@Query('courseCode') courseCode?:unknown){return this.assessment.questions(req.auth.accountId,centerId,courseCode);}
  @Post('centers/:centerId/questions') @Header('Cache-Control','private, no-store')
  draftQuestion(@Req() req:Request,@Param('centerId') centerId:string,@Body() body:unknown){return this.assessment.draftQuestion(req.auth.accountId,centerId,body);}
  @Get('questions/:id') @Header('Cache-Control','private, no-store')
  question(@Req() req:Request,@Param('id') id:string){return this.assessment.questionPreview(req.auth.accountId,id);}
  @Post('questions/:id/decision') @Header('Cache-Control','private, no-store')
  questionDecision(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.assessment.decideQuestion(req.auth.accountId,id,body);}
  @Get('curricula/:id/exams') @Header('Cache-Control','private, no-store')
  exams(@Req() req:Request,@Param('id') id:string){return this.assessment.exams(req.auth.accountId,id);}
  @Post('curricula/:id/exams') @Header('Cache-Control','private, no-store')
  draftExam(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.assessment.draftExam(req.auth.accountId,id,body);}
  @Get('exams/:id') @Header('Cache-Control','private, no-store')
  exam(@Req() req:Request,@Param('id') id:string){return this.assessment.examPreview(req.auth.accountId,id);}
  @Post('exams/:id/decision') @Header('Cache-Control','private, no-store')
  examDecision(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.assessment.decideExam(req.auth.accountId,id,body);}
  @Get('review/queue') @Header('Cache-Control','private, no-store')
  queue(@Req() req:Request){return this.assessment.reviewQueue(req.auth.accountId);}
  @Get('mine/enrollments/:id/exams') @Header('Cache-Control','private, no-store')
  mine(@Req() req:Request,@Param('id') id:string){return this.assessment.mine(req.auth.accountId,id);}
  @Get('mine/enrollments/:id/results') @Header('Cache-Control','private, no-store')
  history(@Req() req:Request,@Param('id') id:string){return this.assessment.history(req.auth.accountId,id);}
  @Post('mine/enrollments/:id/exams/:examId/attempts') @Header('Cache-Control','private, no-store')
  start(@Req() req:Request,@Param('id') id:string,@Param('examId') examId:string,@Body() body:unknown){return this.assessment.start(req.auth.accountId,id,examId,body);}
  @Get('mine/enrollments/:id/attempts/:attemptId') @Header('Cache-Control','private, no-store')
  attempt(@Req() req:Request,@Param('id') id:string,@Param('attemptId') attemptId:string){return this.assessment.attempt(req.auth.accountId,id,attemptId);}
  @Post('mine/enrollments/:id/attempts/:attemptId/submit') @Header('Cache-Control','private, no-store')
  submit(@Req() req:Request,@Param('id') id:string,@Param('attemptId') attemptId:string,@Body() body:unknown){return this.assessment.submit(req.auth.accountId,id,attemptId,body);}
  @Get('centers/:centerId/results') @Header('Cache-Control','private, no-store')
  results(@Req() req:Request,@Param('centerId') centerId:string,@Query('curriculumVersionId') curriculumVersionId?:unknown){return this.assessment.centerResults(req.auth.accountId,centerId,curriculumVersionId);}
  @Get('professional/enrollments/:id/progress') @Header('Cache-Control','private, no-store')
  progress(@Req() req:Request,@Param('id') id:string){return this.assessment.professionalProgress(req.auth.accountId,id);}
}
