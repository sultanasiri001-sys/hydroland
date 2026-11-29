import {useLocalSearchParams} from 'expo-router';
import {useProduct} from '../src/product-context';
import {ExecutiveWorkspace} from '../src/product-executive-ui';
import {Screen, SignIn} from '../src/product-ui';
import {safeReturnTo} from '../src/navigation';
import {query} from '../src/product-model';
export default function ExecutiveDecisions() {const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{organizationId?: string; documentId?: string}>(); const organizationId = typeof params.organizationId === 'string' ? params.organizationId : '', documentId = typeof params.documentId === 'string' ? params.documentId : ''; return <Screen testID="executive-screen" title={t('القرارات والمتابعة التنفيذية', 'Executive decisions and follow-up')}>{profile ? <ExecutiveWorkspace key={JSON.stringify([authKey, organizationId, documentId])} organizationId={organizationId} documentId={documentId}/> : <SignIn returnTo={safeReturnTo('/executive-decisions' + query({organizationId, documentId}))}/>}</Screen>;}
