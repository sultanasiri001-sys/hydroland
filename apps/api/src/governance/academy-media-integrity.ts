import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma, type AcademyCatalogEntry } from '@prisma/client';
import { createHash } from 'node:crypto';

/** Called only after the enclosing curriculum/enrollment scope was established. */
export async function assertAcademyMedia(tx: Prisma.TransactionClient, id: string, centerId: string, expectedHash?: string, catalogCourseId?: string | null) {
  await tx.$queryRaw`SELECT "id" FROM "AcademyMediaAsset" WHERE "id"=${id} FOR SHARE`;
  const asset = await tx.academyMediaAsset.findUnique({where:{id}});
  if (!asset || asset.centerOrganizationId !== centerId) throw new ForbiddenException('Academy media access denied.');
  if (!catalogCourseId) throw new ConflictException('A catalog course is required for agency-scoped library media.');
  let cursor: string | null=catalogCourseId,agencyMatched=false;
  const seen=new Set<string>();
  while(cursor){
    if(seen.size>8||seen.has(cursor))throw new ConflictException('Invalid academy media agency scope.');
    seen.add(cursor);
    await tx.$queryRaw`SELECT "id" FROM "AcademyCatalogEntry" WHERE "id"=${cursor} FOR SHARE`;
    const node:AcademyCatalogEntry|null=await tx.academyCatalogEntry.findUnique({where:{id:cursor}});
    if(!node||node.state!=='PUBLISHED'||!node.publishedRevisionId)throw new ConflictException('The media agency is no longer published.');
    if(node.kind==='AGENCY'&&node.id===asset.catalogAgencyId)agencyMatched=true;
    cursor=node.parentId;
  }
  if(!agencyMatched)throw new ForbiddenException('Library rights do not cover this training agency.');
  if (asset.state !== 'PUBLISHED' || asset.rightsValidUntil <= new Date() || !asset.reviewedByAccountId ||
      asset.createdByAccountId === asset.reviewedByAccountId || !asset.reviewReference || !asset.fileSafetyReference)
    throw new ConflictException('Academy media is not published with current reviewed rights.');
  await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text IN (${asset.createdByAccountId},${asset.reviewedByAccountId}) ORDER BY "id" FOR SHARE`;
  const [author,reviewer] = await Promise.all([
    tx.account.findUnique({where:{id:asset.createdByAccountId},select:{personId:true}}),
    tx.account.findUnique({where:{id:asset.reviewedByAccountId},select:{personId:true}}),
  ]);
  if (!author || !reviewer || author.personId === reviewer.personId) throw new ConflictException('Independent media review is required.');
  const actualHash = createHash('sha256').update(asset.bytes).digest('hex');
  if (asset.byteSize !== asset.bytes.length || actualHash !== asset.contentHash || (expectedHash && expectedHash !== actualHash))
    throw new ConflictException('Academy media integrity check failed.');
  return asset;
}
