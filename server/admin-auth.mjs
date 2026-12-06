import { createHmac, timingSafeEqual } from 'node:crypto';
import { createAuthServer, NEON_AUTH_SESSION_COOKIE_NAME } from '@neon/auth/server';

const cookieName = 'bomas_studio';
const sessionSeconds = 8 * 60 * 60;

const studioAdminEmails = new Set([
  'shefkiu.genc@gmail.com',
  'blendishefkiu1@gmail.com',
]);

export function isStudioAdminEmail(email) {
  return typeof email === 'string' && studioAdminEmails.has(email.trim().toLowerCase());
}

export function isAdmin(user) {
  return user?.emailVerified === true && isStudioAdminEmail(user.email);
}

function cookieSecret() {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!secret || secret.length < 32) throw new Error('Missing studio session secret');
  return secret;
}

function signature(payload) {
  return createHmac('sha256', cookieSecret()).update('bomas-studio:' + payload).digest('base64url');
}

function readToken(request) {
  const value = request.headers.get('cookie')?.split(/;\s*/).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  const match = /^([\w-]{1,1500})\.([\w-]{43})$/.exec(value ?? '');
  if (!match || !timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(match[1])))) return null;
  const { token, expires } = JSON.parse(Buffer.from(match[1], 'base64url').toString());
  return expires > Date.now() ? token : null;
}

export function studioAuth(request) {
  let token = readToken(request);
  const auth = createAuthServer({
    baseUrl: process.env.NEON_AUTH_BASE_URL,
    cookieSecret: cookieSecret(),
    sameSite: 'strict',
    context: () => ({
      getCookies: () => token ? `${NEON_AUTH_SESSION_COOKIE_NAME}=${token}` : '',
      setCookie: (name, value) => { if (name === NEON_AUTH_SESSION_COOKIE_NAME) token = value || null; },
      getHeader: name => request.headers.get(name),
      getOrigin: () => new URL(request.url).origin,
      getFramework: () => 'vercel',
    }),
  });
  return { auth, token: () => token };
}

export async function getAdmin(request) {
  if (!readToken(request)) return null;
  const { data } = await studioAuth(request).auth.getSession();
  return isAdmin(data?.user) ? data.user : null;
}

export function studioCookie(request, token) {
  const payload = token && Buffer.from(JSON.stringify({ token, expires: Date.now() + sessionSeconds * 1000 })).toString('base64url');
  const value = payload ? `${payload}.${signature(payload)}` : '';
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${token ? sessionSeconds : 0}${secure}`;
}
