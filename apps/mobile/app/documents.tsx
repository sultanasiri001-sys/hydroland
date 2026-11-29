import {useLocalSearchParams} from 'expo-router';
import {useProduct} from '../src/product-context';
import {DocumentWorkspace} from '../src/product-documents-ui';
import {Screen, SignIn} from '../src/product-ui';
import {safeReturnTo} from '../src/navigation';
import {query} from '../src/product-model';

export default function Documents() {
  const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{organizationId?: string; documentId?: string}>();
  const organizationId = typeof params.organizationId === 'string' ? params.organizationId : '', documentId = typeof params.documentId === 'string' ? params.documentId : '';
  return <Screen testID="documents-screen" title={t('الوثائق والمراجعات', 'Documents and reviews')}>{profile ? <DocumentWorkspace key={JSON.stringify([authKey, organizationId, documentId])} initialOrganization={organizationId} initialDocument={documentId}/> : <SignIn returnTo={safeReturnTo('/documents' + query({organizationId, documentId}))}/>}</Screen>;
}
