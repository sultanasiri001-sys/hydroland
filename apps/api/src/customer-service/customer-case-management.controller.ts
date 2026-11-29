import { Body, Controller, Get, Header, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { CustomerCaseManagementService, StaffInput } from './customer-case-management.service';

type ActorRequest = { auth: { accountId: string; sessionId: string } };

@UseGuards(AccessTokenGuard, AdminGuard)
@Controller('customer-service/admin/cases')
export class CustomerCaseManagementController {
  constructor(private readonly cases: CustomerCaseManagementService) {}

  @Get() @Header('Cache-Control', 'private, no-store')
  list(@Req() req: ActorRequest, @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('pageSize', new ParseIntPipe({ optional: true })) pageSize?: number) { return this.cases.list(req.auth.accountId, page, pageSize); }

  @Get('assignees') @Header('Cache-Control', 'private, no-store')
  assignees(@Req() req: ActorRequest) { return this.cases.assignees(req.auth.accountId); }

  @Get(':id') @Header('Cache-Control', 'private, no-store')
  get(@Req() req: ActorRequest, @Param('id') id: string) { return this.cases.get(req.auth.accountId, id, req.auth.sessionId); }

  @Post(':id/assign') assign(@Req() req: ActorRequest, @Param('id') id: string, @Body() input: StaffInput) {
    return this.cases.act(req.auth.accountId, id, 'ASSIGN', input, req.auth.sessionId);
  }

  @Post(':id/wait') wait(@Req() req: ActorRequest, @Param('id') id: string, @Body() input: StaffInput) {
    return this.cases.act(req.auth.accountId, id, 'WAIT', input, req.auth.sessionId);
  }

  @Post(':id/escalate') escalate(@Req() req: ActorRequest, @Param('id') id: string, @Body() input: StaffInput) {
    return this.cases.act(req.auth.accountId, id, 'ESCALATE', input, req.auth.sessionId);
  }

  @Post(':id/resolve') resolve(@Req() req: ActorRequest, @Param('id') id: string, @Body() input: StaffInput) {
    return this.cases.act(req.auth.accountId, id, 'RESOLVE', input, req.auth.sessionId);
  }
}
