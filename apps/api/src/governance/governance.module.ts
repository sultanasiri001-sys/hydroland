import { AcademyContentController } from './academy-content.controller';
import { AcademyContentService } from './academy-content.service';
import { AcademyCatalogController } from './academy-catalog.controller';
import { AcademyCatalogService } from './academy-catalog.service';
import { AcademyAssessmentController } from './academy-assessment.controller';
import { AcademyAssessmentService } from './academy-assessment.service';
import { AcademyLiveController, AcademyZoomWebhookController } from './academy-live.controller';
import { AcademyLiveService } from './academy-live.service';
import { AcademyZoomProvider } from './academy-zoom.provider';
import { AcademyMediaController } from './academy-media.controller';
import { AcademyMediaService } from './academy-media.service';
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
  controllers: [TrainingController, AcademyContentController, AcademyCatalogController, AcademyAssessmentController, AcademyLiveController, AcademyZoomWebhookController, AcademyMediaController],
  providers: [AcademyContentService, AcademyCatalogService, AcademyAssessmentService, AcademyLiveService, AcademyZoomProvider, AcademyMediaService, TrainingStandardReadinessService, TrainingCertificateService, TrainingCourseProgressService, TrainingSessionService, TrainingAssignmentService, PolicyEngineService, ApprovalEngineService, TrainingAuthorizationService, TrainingEligibilityService, TrainingWorkflowService, TrainingOperationsService, TrainingGovernanceService, TrainingRepositoryService, TrainingProfessionalProfileService],
  exports: [TrainingSessionService, TrainingAssignmentService, PolicyEngineService, ApprovalEngineService, TrainingAuthorizationService, TrainingEligibilityService, TrainingWorkflowService, TrainingOperationsService, TrainingGovernanceService, TrainingRepositoryService, TrainingProfessionalProfileService, AuditModule],
})
export class GovernanceModule {}
