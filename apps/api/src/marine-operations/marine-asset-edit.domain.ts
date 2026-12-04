import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { MARINE_ASSET_TYPES, type MarineAssetType } from './marine-operations.domain';

export function marineAssetEditInput(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('MARINE_ASSET_EDIT_INVALID_FIELDS');
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some(key => !['name','assetType','passengerCapacity','reason','expectedRevision','confirmed'].includes(key))) throw new BadRequestException('MARINE_ASSET_EDIT_INVALID_FIELDS');
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 120 || /[\u0000-\u001f\u007f]/.test(body.name)) throw new BadRequestException('MARINE_ASSET_EDIT_INVALID_NAME');
  if (!MARINE_ASSET_TYPES.includes(body.assetType as MarineAssetType)) throw new BadRequestException('MARINE_ASSET_EDIT_INVALID_TYPE');
  if (body.passengerCapacity !== null && (typeof body.passengerCapacity !== 'number' || !Number.isSafeInteger(body.passengerCapacity) || body.passengerCapacity < 1 || body.passengerCapacity > 2147483647)) throw new BadRequestException('MARINE_ASSET_EDIT_INVALID_CAPACITY');
  if (typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.trim().length > 1000 || /[\u0000-\u001f\u007f]/.test(body.reason)) throw new BadRequestException('MARINE_ASSET_EDIT_REASON_REQUIRED');
  if (typeof body.expectedRevision !== 'string' || !/^[a-f0-9]{64}$/.test(body.expectedRevision) || body.confirmed !== true) throw new BadRequestException('MARINE_ASSET_EDIT_CONFIRMATION_REQUIRED');
  return {name: body.name.trim(), assetType: body.assetType as MarineAssetType, passengerCapacity: body.passengerCapacity as number | null,
    reason: body.reason.trim(), expectedRevision: body.expectedRevision};
}

type EditableAsset = {id: string; organizationId: string; name: string; assetType: string; passengerCapacity: number | null; status: string; updatedAt: Date;
  documents: Array<{id: string; status: string; updatedAt: Date}>};

/** Bind the owner's form to the original asset and all document decisions.
 * A document upload/decision makes an older edit form stale. */
export function marineAssetEditRevision(asset: EditableAsset) {
  return createHash('sha256').update(JSON.stringify({id: asset.id, organizationId: asset.organizationId, name: asset.name, assetType: asset.assetType,
    passengerCapacity: asset.passengerCapacity, status: asset.status, updatedAt: asset.updatedAt,
    documents: asset.documents.map(document => ({id: document.id, status: document.status, updatedAt: document.updatedAt})).sort((a,b) => a.id.localeCompare(b.id))})).digest('hex');
}
