import {useLocalSearchParams} from 'expo-router';
import {useProduct} from '../src/product-context';
import {AdministrativeWorkspace} from '../src/product-administrative-ui';
import {Screen, SignIn} from '../src/product-ui';
import {query} from '../src/product-model';
import {safeReturnTo} from '../src/navigation';
export default function AdministrativeAffairs() {const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{organizationId?: string; recordId?: string; workspace?: string}>(), organizationId = typeof params.organizationId === 'string' ? params.organizationId : '', recordId = typeof params.recordId === 'string' ? params.recordId : '', workspace = params.workspace === 'EVIDENCE' ? 'EVIDENCE' : 'REGISTER'; return <Screen testID="administrative-screen" title={t('الوارد والصادر والمراسلات الإدارية', 'Incoming, outgoing and administrative records')}>{profile ? <AdministrativeWorkspace key={JSON.stringify([authKey, organizationId, recordId, workspace])} initialOrganization={organizationId} initialTab={workspace} initialRecord={recordId}/> : <SignIn returnTo={safeReturnTo('/administrative-affairs' + query({organizationId, recordId, workspace}))}/>}</Screen>;}
