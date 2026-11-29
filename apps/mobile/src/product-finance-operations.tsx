import {useState} from 'react';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {financeOperationsApi as api} from './product-finance-operations-client';
import {FinanceRefunds, FinanceMandates} from './product-finance-refunds';
import {FinanceTransfers, FinancePayees} from './product-finance-transfers';
import {FinanceEntitlements} from './product-finance-entitlements';
import {roles, rows, text} from './product-model';
import {Button, Card, Choices, Paragraph, Resource} from './product-ui';

/** Embed in /center-finance. Financial mandates can belong to an account without a center shift. */
export function FinanceOperations() {
  const {profile, authKey} = useProduct();
  return profile ? <Operations key={authKey}/> : null;
}
export default FinanceOperations;
function Operations() {
  const {t, profile} = useProduct(), [open, setOpen] = useState(false), [tab, setTab] = useState('REFUNDS');
  const administrator = roles(profile).includes('ADMIN');
  return <Card testID="finance-operations" title={t('الاسترداد والمستحقات والتحويلات', 'Refunds, entitlements and transfers')}>
    <Button testID="finance-operations-open" kind="quiet" label={open ? t('إخفاء العمليات المالية', 'Hide financial operations') : t('فتح العمليات المالية', 'Open financial operations')} onPress={() => setOpen(!open)}/>
    {open ? <><Choices testID="finance-operations-tab" label={t('العملية المالية', 'Financial operation')} value={tab} onChange={setTab} options={[{value: 'REFUNDS', label: t('الاسترداد', 'Refunds')}, {value: 'ENTITLEMENTS', label: t('المستحقات', 'Entitlements')}, {value: 'TRANSFERS', label: t('الحوالات', 'Transfers')}, {value: 'PAYEES', label: t('المستفيدون', 'Payees')}, ...(administrator ? [{value: 'MANDATES', label: t('التفويض المالي', 'Financial mandate')}] : [])]}/>
      {tab === 'REFUNDS' ? <FinanceRefunds/> : <CenterOperations key={tab} tab={tab} ownerCandidate={administrator}/>}
    </> : null}
  </Card>;
}
function CenterOperations({tab, ownerCandidate}: {tab: string; ownerCandidate: boolean}) {
  const {t} = useProduct(), [selected, setSelected] = useState(''), data = useProductResource(signal => api.centers(ownerCandidate, signal), [ownerCandidate]);
  const centers = rows(data.data?.centers), center = centers.find(row => row.id === selected) ?? centers[0];
  return <Resource {...data} retry={() => void data.refresh()} empty={tab !== 'MANDATES' && !centers.length}>
    {tab === 'MANDATES' ? data.data?.owner === true ? <FinanceMandates/> : <Paragraph>{t('لم يثبت الخادم صلاحية مالك المنصة المالية لهذا الحساب.', 'The server did not confirm platform finance owner authority for this account.')}</Paragraph> : center ? <>
      <Choices testID="finance-operations-center" label={t('المركز المصرح به', 'Authorized center')} value={text(center.id)} onChange={setSelected} options={centers.map(row => ({value: text(row.id), label: text(row.organizationName) + ' · ' + text(row.name ?? row.nameAr)}))}/>
      {tab === 'ENTITLEMENTS' ? <FinanceEntitlements key={text(center.id)} center={center}/> : tab === 'TRANSFERS' ? <FinanceTransfers key={text(center.id)} centerId={text(center.id)}/> : <FinancePayees key={text(center.id)} centerId={text(center.id)}/>}
    </> : null}
  </Resource>;
}
