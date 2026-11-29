import Constants from 'expo-constants';
import {Platform} from 'react-native';
import {apiFetch, ApiError} from './api';
import {SessionChangedError} from './session';

const clientId = (value: unknown) => typeof value === 'string' && /^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(value) ? value : null;
export async function googleNativeConfiguration(signal?: AbortSignal) {
  const configuration = await apiFetch<{enabled?: boolean; clientId?: string | null}>('/auth/google/config', {signal});
  const webClientId = clientId(configuration.clientId);
  const iosClientId = clientId(Constants.expoConfig?.extra?.googleIosClientId);
  const native = Platform.OS === 'android' || Platform.OS === 'ios';
  const isolated = Constants.expoConfig?.extra?.hydrolandBuildProfile === 'acceptance';
  return {enabled: !isolated && native && configuration.enabled === true && Boolean(webClientId) && (Platform.OS !== 'ios' || Boolean(iosClientId)), webClientId, iosClientId};
}
/** Obtain only the ID token expected by the existing server. Never persist a
 * Google token or turn a provider identity into an application session here. */
export async function nativeGoogleCredential(current: () => boolean): Promise<string | null> {
  const config = await googleNativeConfiguration();
  if (!current()) throw new SessionChangedError();
  if (!config.enabled || !config.webClientId) throw new ApiError(503, 'Google sign-in unavailable for this build.');
  const {GoogleSignin, isSuccessResponse, statusCodes} = await import('@react-native-google-signin/google-signin');
  if (!current()) throw new SessionChangedError();
  GoogleSignin.configure({webClientId: config.webClientId, ...(config.iosClientId ? {iosClientId: config.iosClientId} : {}), offlineAccess: false});
  try {
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
    if (!current()) throw new SessionChangedError();
    const result = await GoogleSignin.signIn();
    if (!current()) throw new SessionChangedError();
    if (!isSuccessResponse(result)) return null;
    const credential = result.data.idToken;
    if (typeof credential !== 'string' || credential.length < 100 || credential.length > 20000) throw new ApiError(401, 'Google identity credential unavailable.');
    return credential;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  } finally {
    // The app uses its own revocable server session after this exchange.
    // Google SDK credentials are not an alternate login or offline authority.
    try {await GoogleSignin.signOut();} catch { /* Never log provider credentials. */ }
  }
}
