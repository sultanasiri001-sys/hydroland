import {useLocalSearchParams} from 'expo-router';
import {useProduct} from '../src/product-context';
import {CooperationWorkspace} from '../src/product-cooperation-ui';
import {query} from '../src/product-model';
import {Screen, SignIn} from '../src/product-ui';
import {safeReturnTo} from '../src/navigation';
export default function CooperationContracts() {
  const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{documentId?: string; organizationId?: string}>(), documentId = typeof params.documentId === 'string' ? params.documentId : '', organizationId = typeof params.organizationId === 'string' ? params.organizationId : '', returnTo = '/cooperation-contracts' + query({documentId, organizationId});
  return <Screen testID="cooperation-screen" title={t('عقود التعاون وتوقيع الأطراف', 'Cooperation contracts and party signatures')}>{profile ? <CooperationWorkspace key={JSON.stringify([authKey, documentId, organizationId])} initialDocument={documentId} initialOrganization={organizationId}/> : <SignIn returnTo={safeReturnTo(returnTo)}/>}</Screen>;
}
