import {useRef} from 'react';
import {randomUUID} from 'expo-crypto';
import {Row} from './product-model';
/** Keys live only in the authenticated component lifetime; an identical retry retains its original body/key. */
export function useRequestKey() {const pending = useRef(new Map<string, string>()); return (body: Row, keyName: 'requestId' | 'requestKey' = 'requestId') => {const fingerprint = keyName + ':' + JSON.stringify(body); if (!pending.current.has(fingerprint)) pending.current.set(fingerprint, randomUUID()); return {...body, [keyName]: pending.current.get(fingerprint)!};};}
