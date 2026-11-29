import {useState} from 'react';
import {useLocalSearchParams} from 'expo-router';
import {useProduct} from './product-context';
import {query, roles, text} from './product-model';
import {safeReturnTo} from './navigation';
import {Choices, Paragraph, Screen, SignIn} from './product-ui';
import {TechnologyRequests} from './product-technology-requests';
import {TechnologyAccess} from './product-technology-access';

export default function Technology() {
  const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{requestId?: string; view?: string}>();
  const requestId = text(params.requestId, ''), view = text(params.view, '');
  return <Screen testID="technology-screen" title={t('التقنية والأمن', 'Technology and security')}>{profile ? <TechnologyWorkspace key={JSON.stringify([authKey, requestId, view])} requestId={requestId} initialView={view}/> : <SignIn returnTo={safeReturnTo('/technology' + query({requestId, view}))}/>}</Screen>;
}
function TechnologyWorkspace({requestId, initialView}: {requestId: string; initialView: string}) {
  const {profile, t} = useProduct(), active = roles(profile), admin = active.includes('ADMIN'), permitted = admin || active.includes('STAFF'), [view, setView] = useState(initialView === 'AGENT_ACCESS' && admin ? 'AGENT_ACCESS' : 'REQUESTS');
  if (!permitted) return <Paragraph>{t('تحتاج مساحة التقنية إلى حساب موظف أو إدارة فعّال. يتحقق كل طلب من تكليفك الحالي ومدته.', 'The technology workspace requires an active staff or administration account. Each request checks your current assignment and its expiry.')}</Paragraph>;
  return <><Choices testID="technology-view" label={t('مساحة العمل', 'Workspace')} value={view} options={[{value: 'REQUESTS', label: t('طلبات التقنية والتكليفات', 'Technology requests and assignments')}, ...(admin ? [{value: 'AGENT_ACCESS', label: t('توصيات الأمن وإجراءاتها المحددة', 'Security recommendations and bounded actions')}] : [])]} onChange={setView}/>{view === 'AGENT_ACCESS' && admin ? <TechnologyAccess/> : <TechnologyRequests initialRequestId={requestId}/>}</>;
}
