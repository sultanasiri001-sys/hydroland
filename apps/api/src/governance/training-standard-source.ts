import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { parseTrainingStandard, trainingStandardHash } from './training-standard-profile';

export const TRAINING_STANDARD_CATEGORY='TRAINING_STANDARD_PROFILE';
const json=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};

/** Single native source reader shared by catalog publication and operational gates. */
export function readApprovedTrainingProfile(row:{id:string;state:string;metadata:unknown}|null,now=new Date()){
  const metadata=json(row?.metadata),approval=json(metadata.approval);
  if(!row||row.state!=='APPROVED'||!approval.reviewedByAccountId||!approval.approvalReference||!Number.isFinite(Date.parse(String(approval.reviewedAt)))||Date.parse(String(approval.reviewedAt))>now.getTime()||!(Date.parse(String(approval.validUntil))>now.getTime()))
    throw new ConflictException({code:'TRAINING_STANDARD_NOT_APPROVED',message:'لا يوجد إصدار نافذ معتمد لبرنامج المنظمة؛ يبقى التدريب موقوفًا.'});
  const profile=parseTrainingStandard(metadata.profile),hash=trainingStandardHash(profile);
  if(hash!==metadata.contentHash||hash!==approval.profileHash||metadata.createdByAccountId===approval.reviewedByAccountId)
    throw new ConflictException('مصدر المعيار أو مراجعته لا يطابقان الإصدار المعتمد.');
  return{id:row.id,profile,contentHash:hash};
}
export async function approvedTrainingProfile(tx:Prisma.TransactionClient,id:string,at=new Date()){
  await tx.$queryRaw`SELECT "id" FROM "PolicyControl" WHERE "id"::text=${id} AND "category"=${TRAINING_STANDARD_CATEGORY} FOR SHARE`;
  const row=await tx.policyControl.findFirst({where:{id,category:TRAINING_STANDARD_CATEGORY}});
  // A past activity date cannot revive an approval that is no longer current.
  readApprovedTrainingProfile(row);
  return readApprovedTrainingProfile(row,at);
}
