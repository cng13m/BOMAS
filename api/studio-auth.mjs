import { getAdmin, isAdmin, isStudioAdminEmail, studioAuth, studioCookie } from '../server/admin-auth.mjs';
import { database, json, sameOrigin } from '../server/services.mjs';
import { handleAuthRequest } from '@neon/auth/server';

const passwordAdministrator = 'shefkiu.genc@gmail.com';
const passwordRecipient = 'blendishefkiu1@gmail.com';

function canSetBlendiPassword(user) {
  return user?.email?.toLowerCase() === passwordAdministrator;
}

export default {
  async fetch(request) {
    try {
      if (request.method === 'GET') {
        const user = await getAdmin(request);
        return json({ signedIn: Boolean(user), canSetBlendiPassword: canSetBlendiPassword(user) });
      }
      if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
      if (!sameOrigin(request)) return json({ error: 'Open the studio directly to continue.' }, 403);

      const input = await request.json().catch(() => null);
      const { auth, token } = studioAuth(request);
      if (input?.action === 'sign-out') {
        if (token()) await auth.signOut().catch(() => null);
        return json({ signedIn: false }, 200, { 'Set-Cookie': studioCookie(request, null) });
      }

      const email = typeof input?.email === 'string' && input.email.trim().toLowerCase();
      if (input?.action === 'request-password-reset') {
        // Only allowlisted administrators can receive recovery mail.
        if (isStudioAdminEmail(email)) {
          const sql = database();
          const allowed = await sql`
            INSERT INTO bomas_admin_login_limit (id, next_request_at)
            VALUES (true, now() + interval '45 seconds')
            ON CONFLICT (id) DO UPDATE SET next_request_at = EXCLUDED.next_request_at
            WHERE bomas_admin_login_limit.next_request_at <= now()
            RETURNING id
          `;
          if (!allowed.length) return json({ error: 'Wait 45 seconds before requesting another code.' }, 429);
          const recoveryRequest = new Request(request.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: new URL(request.url).origin },
            body: JSON.stringify({ email }),
          });
          const response = await handleAuthRequest(process.env.NEON_AUTH_BASE_URL, recoveryRequest, 'email-otp/request-password-reset');
          if (!response.ok) return json({ error: 'The recovery code could not be sent. Try again in a minute.' }, 503);
        }
        return json({ accepted: true });
      }

      const password = input?.password;
      if (input?.action === 'set-blendi-password') {
        const admin = await getAdmin(request);
        if (!admin) return json({ error: 'Sign in again to continue.' }, 401);
        if (!canSetBlendiPassword(admin)) return json({ error: 'This account cannot set Blendi’s password.' }, 403);
        if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
          return json({ error: 'Choose a password of 12 to 128 characters.' }, 400);
        }

        const sql = database();
        const users = await sql`
          SELECT id FROM neon_auth."user"
          WHERE email = ${passwordRecipient} AND "emailVerified" IS TRUE AND role = 'admin'
        `;
        if (users.length !== 1) return json({ error: 'Blendi’s verified administrator account could not be found.' }, 409);

        const { error } = await auth.admin.setUserPassword({ userId: users[0].id, newPassword: password });
        if (error) return json({ error: 'Neon Auth could not set the password. Sign in again and retry.' }, 502);
        return json({ saved: true });
      }
      if (input?.action === 'reset-password') {
        if (!isStudioAdminEmail(email) || typeof input.code !== 'string' || !/^\d{6}$/.test(input.code) ||
            typeof password !== 'string' || password.length < 12 || password.length > 128) {
          return json({ error: 'Enter the six-digit recovery code and a password of 12 to 128 characters.' }, 400);
        }
        const { error } = await auth.emailOtp.resetPassword({ email, otp: input.code, password });
        if (error) return json({ error: 'This recovery code could not be used. Request a new code and try again.' }, 400);
        return json({ saved: true }, 200, { 'Set-Cookie': studioCookie(request, null) });
      }

      if (input?.action !== 'sign-in' || !isStudioAdminEmail(email) || typeof password !== 'string' ||
          !password.length || password.length > 128) {
        return json({ error: 'Incorrect email or password.' }, 401);
      }
      const { data, error } = await auth.signIn.email({ email, password });
      if (error?.status === 429) return json({ error: 'Too many attempts. Wait a minute and try again.' }, 429);
      if (error || !token()) return json({ error: 'Incorrect email or password.' }, 401);

      // Authorize the verified identity before issuing an application session.
      if (!isAdmin(data?.user)) return json({ error: 'This account cannot access the studio.' }, 403);
      return json({ signedIn: true, canSetBlendiPassword: canSetBlendiPassword(data.user) }, 200, { 'Set-Cookie': studioCookie(request, token()) });
    } catch {
      return json({ error: 'Studio sign-in is temporarily unavailable.' }, 503);
    }
  },
};
