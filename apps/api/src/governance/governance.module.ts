import { AcademyContentController } from './academy-content.controller';
import { AcademyContentService } from './academy-content.service';
import { TrainingSessionService } from './training-session.service';
import { TrainingAssignmentService } from './training-assignment.service';
import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { ApprovalEngineService } from './approval-engine.service';
import { PolicyEngineService } from './policy-engine.service';
import { TrainingAuthorizationService } from './training-authorization.service';
import { TrainingEligibilityService } from './training-eligibility.service';
import { TrainingWorkflowService } from './training-workflow.service';
import { TrainingOperationsService } from './training-operations.service';
import { TrainingGovernanceService } from './training-governance.service';
import { TrainingRepositoryService } from './training-repository.service';
import { TrainingProfessionalProfileService } from './training-professional-profile.service';
import { TrainingCourseProgressService } from './training-course-progress.service';
import { TrainingCertificateService } from './training-certificate.service';
import { TrainingController } from './training.controller';
import { TrainingStandardReadinessService } from './training-standard-readiness.service';

@Module({
  imports: [AuditModule, AuthModule],
  controllers: [TrainingController, AcademyContentController],
  providers: [AcademyContentService, TrainingStandardReadinessService, TrainingCertificateService, TrainingCourseProgressService, TrainingSessionService, TrainingAssignmentService, PolicyEngineService, ApprovalEngineService, TrainingAuthorizationService, TrainingEligibilityService, TrainingWorkflowService, TrainingOperationsService, TrainingGovernanceService, TrainingRepositoryService, TrainingProfessionalProfileService],
  exports: [TrainingSessionService, TrainingAssignmentService, PolicyEngineService, ApprovalEngineService, TrainingAuthorizationService, TrainingEligibilityService, TrainingWorkflowService, TrainingOperationsService, TrainingGovernanceService, TrainingRepositoryService, TrainingProfessionalProfileService, AuditModule],
})
export class GovernanceModule {}
