import {ApiError} from './api';
import {Row, object} from './product-model';
export const contractRevision = (row: Row) => ({expectedVersion: row.version, expectedContentHash: row.contentHash});
/** Content hashes alone do not bind signatures, review decisions or present capabilities. */
export function contractFingerprint(row: Row) {return JSON.stringify([row.id, row.version, row.contentHash, row.status ?? row.state, row.reviews, row.internalApproval, row.ownerDepartmentApproval, row.signatures, row.seal, row.centerSeal, row.history, row.capabilities, row.sources]);}
export const unknownContractResponse = (error: unknown) => !(error instanceof ApiError) || error.status >= 500;
export function sameContract(row: Row, fresh: Row) {if (contractFingerprint(row) !== contractFingerprint(fresh)) throw new ApiError(409, 'The contract or its authority changed. Reload and review the current version.'); return fresh;}
export const contractName = (row: Row, locale: string) => String(row[locale === 'ar' ? 'titleAr' : 'titleEn'] || row.referenceNumber || row.id || '');
export function contractDate(value: string) {const parsed = Date.parse(value); return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;}
export const libraryContent = (row: Row) => object(row.content);
