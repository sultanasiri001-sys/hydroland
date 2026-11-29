import {useLocalSearchParams} from 'expo-router';
import {useProduct} from '../src/product-context';
import {ContractLibraryWorkspace} from '../src/product-contract-library-ui';
import {query} from '../src/product-model';
import {Screen, SignIn} from '../src/product-ui';
import {safeReturnTo} from '../src/navigation';
export default function ContractLibrary() {
  const {profile, authKey, t} = useProduct(), params = useLocalSearchParams<{templateId?: string}>(), templateId = typeof params.templateId === 'string' ? params.templateId : '', returnTo = '/contract-library' + query({templateId});
  return <Screen testID="contract-library-screen" title={t('مكتبة العقود ومراجعاتها', 'Contract library and reviews')}>{profile ? <ContractLibraryWorkspace key={JSON.stringify([authKey, templateId])} initialTemplate={templateId}/> : <SignIn returnTo={safeReturnTo(returnTo)}/>}</Screen>;
}
