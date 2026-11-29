import {useState} from 'react';
import {router} from 'expo-router';
import {centerOperationsApi} from './product-center-operations-client';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, object, roles, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Paragraph, Resource, Screen, SignIn} from './product-ui';
import {CenterTrips} from './product-center-trips';
import {CenterBookings, CenterCustomers} from './product-center-bookings';
import {CenterTeam} from './product-center-team';
import {CenterSafety} from './product-center-safety';
import {CenterCrew} from './product-center-crew';
import {AdminOperations} from './product-center-admin';
import {SafetyReviewSelector} from './product-center-safety-review';

export default function CenterOperations() {
  const {profile, authKey, t} = useProduct();
  return <Screen testID="center-screen" title={t('تشغيل المركز والرحلة', 'Center and trip operations')}>{profile ? <CenterWorkspace key={authKey}/> : <SignIn returnTo="/center"/>}</Screen>;
}
function CenterWorkspace() {
  const {profile, t} = useProduct(), available = roles(profile), manager = available.includes('DIVE_CENTER'), admin = available.includes('ADMIN'), reviewer = available.includes('REVIEWER'), [view, setView] = useState(manager ? 'OVERVIEW' : admin ? 'ADMIN' : reviewer ? 'REVIEW' : 'CREW');
  const options = [...(manager ? [['OVERVIEW', 'ملخص المركز', 'Center overview'], ['TRIPS', 'الرحلات', 'Trips'], ['BOOKINGS', 'الحجوزات', 'Bookings'], ['CUSTOMERS', 'العملاء', 'Customers'], ['TEAM', 'الفريق والاتفاقات', 'Team and agreements'], ['SAFETY', 'السلامة', 'Safety']] : []), ...(admin ? [['ADMIN', 'إدارة التشغيل المركزية', 'Central operations administration']] : []), ...(reviewer ? [['REVIEW', 'مراجعة السلامة', 'Safety review']] : []), ['CREW', 'تكليفات الطاقم', 'Crew assignments']].map(([value, ar, en]) => ({value: value!, label: t(ar!, en!)}));
  return <>{manager ? <Button testID="center-business-profile" kind="quiet" label={t('الملف التجاري للمركز', 'Center business profile')} onPress={() => router.push('/center-business-profile')}/> : null}<Button testID="center-participation" kind="quiet" label={t('أهلية المشاركة والموافقة', 'Participation eligibility and consent')} onPress={() => router.push('/participation')}/><Choices testID="center-view" label={t('مساحة العمل', 'Workspace')} value={view} options={options} onChange={setView}/>
    {admin && view === 'ADMIN' ? <AdminOperations/> : reviewer && view === 'REVIEW' ? <SafetyReviewSelector/> : manager && view === 'OVERVIEW' ? <CenterOverview/> : manager && view === 'TRIPS' ? <CenterTrips/> : manager && view === 'BOOKINGS' ? <CenterBookings/> : manager && view === 'CUSTOMERS' ? <CenterCustomers/> : manager && view === 'TEAM' ? <CenterTeam/> : manager && view === 'SAFETY' ? <CenterSafety/> : <CenterCrew/>}
  </>;
}
function CenterOverview() {
  const {t, locale} = useProduct(), data = useProductResource(signal => centerOperationsApi.overview(signal)), row = object(data.data), metrics = object(row.metrics), operations = object(row.operations), safety = object(row.safety), licenses = object(row.licenses);
  return <><Button testID="center-overview-refresh" kind="quiet" label={t('تحديث الملخص', 'Refresh overview')} onPress={() => void data.refresh()}/><Resource {...data} retry={() => void data.refresh()}>{data.data ? <Card testID="center-overview-loaded" title={text(object(row.center).displayName)}><Facts items={[[t('تاريخ الملخص', 'Summary date'), row.date], [t('الحجوزات الجديدة', 'New bookings'), metrics.newBookings], [t('رحلات اليوم', 'Trips today'), metrics.tripsToday], [t('الأعضاء النشطون', 'Active members'), metrics.activeMembers], [t('مسودات الرحلات', 'Draft trips'), operations.draftTrips], [t('المقاعد المؤكدة اليوم', 'Confirmed seats today'), operations.confirmedSeatsToday], [t('بلاغات مفتوحة', 'Open incidents'), safety.openIncidents], [t('بلاغات حرجة', 'Critical incidents'), safety.criticalIncidents], [t('تراخيص منتهية', 'Expired licenses'), licenses.expired], [t('تراخيص تحتاج استكمالًا', 'Incomplete licenses'), licenses.incomplete]]}/>
    {rows(object(row.schedule).trips).map(trip => <Card key={text(trip.id)} title={text(trip.title)}><State value={trip.status}/><Paragraph>{date(trip.startsAt, locale)}</Paragraph></Card>)}
    <Button testID="center-open-training" label={t('إدارة التدريب والمعايير', 'Manage training and standards')} onPress={() => router.push('/center-training')}/>
    <Button testID="center-open-organization" kind="quiet" label={t('عضويات الجهة ومشترياتها', 'Organization memberships and procurement')} onPress={() => router.push('/organization')}/>
  </Card> : null}</Resource></>;
}
