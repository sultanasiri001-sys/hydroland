import {useState} from 'react';
import {useLocalSearchParams} from 'expo-router';
import {hrApi} from './product-hr-client';
import {HrStaffing} from './product-hr-staffing';
import {HrControls} from './product-hr-controls';
import {HrContracts} from './product-hr-contracts';
import {HrSources} from './product-hr-sources';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {query, roles, text} from './product-model';
import {safeReturnTo} from './navigation';
import {Choices, Paragraph, Resource, Screen, SignIn} from './product-ui';

export default function People() {
  const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{employmentId?: string; organizationId?: string; documentId?: string; templateId?: string}>();
  const selectors = Object.fromEntries(['employmentId', 'organizationId', 'documentId', 'templateId'].map(name => [name, typeof params[name as keyof typeof params] === 'string' ? params[name as keyof typeof params] : '']));
  return <Screen testID="people-screen" title={t('الموظفون والموارد البشرية', 'People and human resources')}>{profile ? <PeopleWorkspace key={JSON.stringify([authKey, selectors])} employmentId={text(params.employmentId, '')} organizationId={text(params.organizationId, '')} documentId={text(params.documentId, '')} templateId={text(params.templateId, '')}/> : <SignIn returnTo={safeReturnTo('/people' + query(selectors))}/>}</Screen>;
}
function PeopleWorkspace({employmentId, organizationId, documentId, templateId}: {employmentId: string; organizationId: string; documentId: string; templateId: string}) {
  const {profile, t} = useProduct(), admin = roles(profile).includes('ADMIN'), capability = useProductResource(signal => hrApi.capability(signal)), [view, setView] = useState(documentId || templateId ? 'SOURCES' : employmentId ? 'CONTRACTS' : 'STAFFING');
  const options = [...(admin || capability.data?.canApprove === true ? [{value: 'STAFFING', label: t('طلبات التعيين', 'Appointment requests')}] : []), ...(admin ? [{value: 'CONTROLS', label: t('ضوابط الموارد البشرية', 'HR controls')}] : []), {value: 'CONTRACTS', label: t('عقود الموظف', 'Employment contracts')}, {value: 'SOURCES', label: t('مصادر المحاضر والحضور', 'Appointment and attendance sources')}];
  return <Resource {...capability} retry={() => void capability.refresh()}><Choices testID="people-view" label={t('مساحة الموارد البشرية', 'HR workspace')} value={view} options={options} onChange={setView}/>
    {view === 'STAFFING' ? admin || capability.data?.canApprove === true ? <HrStaffing delegated={!admin}/> : <Paragraph>{t('لا توجد صلاحية مراجعة تعيينات ظاهرة لحسابك. يمكنك فتح عقد أو مصدر محدد بحسب صلاحياته.', 'No appointment review authority is available to your account. You can open a specific contract or source under its own access rules.')}</Paragraph> : view === 'CONTROLS' && admin ? <HrControls/> : view === 'CONTRACTS' ? <HrContracts initialEmploymentId={employmentId}/> : <HrSources initialOrganizationId={organizationId} initialDocumentId={documentId} initialTemplateId={templateId}/>}
  </Resource>;
}
