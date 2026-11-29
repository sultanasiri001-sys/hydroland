import {useProduct} from '../src/product-context';
import {ResearchWorkspace} from '../src/product-research-ui';
import {Screen, SignIn} from '../src/product-ui';
export default function Research() {const {profile, authKey, t} = useProduct(); return <Screen testID="research-screen" title={t('البحث ودراسة السوق', 'Research and market intelligence')}>{profile ? <ResearchWorkspace key={authKey}/> : <SignIn returnTo="/research"/>}</Screen>;}
