import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config';

let client: OAuth2Client | null = null;

function getClient(): OAuth2Client {
  if (!client) {
    client = new OAuth2Client(config.googleClientId);
  }
  return client;
}

/**
 * Verifies a Google ID token and returns ONLY the HMAC-SHA256 hash of payload.sub.
 * Never reads, stores, or logs email, name, picture, raw token, sub, or resulting hash.
 */
export async function verifyGoogleSignInAndHash(idToken: string): Promise<string> {
  if (!config.googleClientId || !config.participantHashSecret) {
    throw new Error('Google Sign-In is not configured on the server.');
  }
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Google ID token.');
  }

  const ticket = await getClient().verifyIdToken({
    idToken,
    audience: config.googleClientId,
  });

  const payload = ticket.getPayload();
  const sub = payload?.sub;
  if (!sub) {
    throw new Error('Invalid Google token payload.');
  }

  return crypto
    .createHmac('sha256', config.participantHashSecret)
    .update(sub)
    .digest('hex');
}
