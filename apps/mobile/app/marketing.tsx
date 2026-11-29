import {useLocalSearchParams} from 'expo-router';
import {useProduct} from '../src/product-context';
import {MarketingWorkspace} from '../src/product-marketing-ui';
import {query, roles} from '../src/product-model';
import {safeReturnTo} from '../src/navigation';
import {Paragraph, Screen, SignIn} from '../src/product-ui';
export default function Marketing() {const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{campaignId?: string}>(), campaignId = typeof params.campaignId === 'string' ? params.campaignId : ''; return <Screen testID="marketing-screen" title={t('الحملات والتسويق', 'Campaigns and marketing')}>{!profile ? <SignIn returnTo={safeReturnTo('/marketing' + query({campaignId}))}/> : roles(profile).includes('ADMIN') ? <MarketingWorkspace key={JSON.stringify([authKey, campaignId])} initialId={campaignId}/> : <Paragraph testID="marketing-access">{t('مساحة الحملات متاحة للحساب الإداري الذي تثبت الخدمة أنه مالك جهة المنصة الحالي.', 'The campaign workspace is available to an administrative account verified by the service as the current platform owner.')}</Paragraph>}</Screen>;}
