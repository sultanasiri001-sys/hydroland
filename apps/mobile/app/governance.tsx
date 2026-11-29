import {useState} from 'react';
import {useProduct} from '../src/product-context';
import {roles} from '../src/product-model';
import {Choices, Paragraph, Screen, SignIn} from '../src/product-ui';
import {DepartmentReferences, OperationalSourceLinks} from '../src/product-governance-references';
import {OperationalControls, OrganizationDashboard} from '../src/product-governance-controls';

function GovernanceWorkspace() {
  const {t} = useProduct(), [tab, setTab] = useState('REFERENCES');
  return <><Choices testID="governance-tab" label={t('مساحة الإدارة', 'Administration workspace')} value={tab} onChange={setTab} options={[{value: 'REFERENCES', label: t('مراجع الإدارات وتقييم النواقص', 'Department references and gap assessment')}, {value: 'LINKS', label: t('ربط مصفوفة الضوابط', 'Control matrix source links')}, {value: 'CONTROLS', label: t('السياسات التشغيلية', 'Operational controls')}, {value: 'SUMMARY', label: t('ملخص الإدارات', 'Organization summary')}]}/>{tab === 'REFERENCES' ? <DepartmentReferences/> : tab === 'LINKS' ? <OperationalSourceLinks/> : tab === 'CONTROLS' ? <OperationalControls/> : <OrganizationDashboard/>}</>;
}
export default function Governance() {const {profile, authKey, t} = useProduct(); return <Screen testID="governance-screen" title={t('الحوكمة ومراجع الإدارات', 'Governance and department references')}>{!profile ? <SignIn returnTo="/governance"/> : roles(profile).includes('ADMIN') ? <GovernanceWorkspace key={authKey}/> : <Paragraph>{t('هذه المساحة تحتاج صلاحية إدارية سارية.', 'This workspace requires current administrative authority.')}</Paragraph>}</Screen>;}
