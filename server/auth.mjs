import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { demoRoles } from './seed.mjs';
import { clean, requireThat } from './orders.mjs';

const ttl = 60 * 60;
export const demoPassword = 'ScanServeDemo24!';

export const staffAccountDomain = '@staff.scanserve.invalid';
export const staffEmail = (slug, loginId) => createHash('sha256').update(slug + ':' + loginId).digest('hex').slice(0, 40) + staffAccountDomain;

export function createAuth({ supabaseUrl, anonKey, adminKey, demoSecret, fetcher = fetch }) {
  const sign = value => createHmac('sha256', demoSecret).update(value).digest('base64url');
  async function supabase(path, token, body, method = body ? 'POST' : 'GET') {
    requireThat(supabaseUrl && anonKey, 'Authentication is unavailable.', 503);
    return fetcher(supabaseUrl + '/auth/v1/' + path, {
      method, cache: 'no-store',
      headers: { apikey: anonKey, ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  }
  async function authAdmin(path, body, method = body ? 'POST' : 'GET') {
    requireThat(supabaseUrl && adminKey, 'Staff account setup is unavailable here.', 503);
    const response = await fetcher(supabaseUrl + '/auth/v1/admin/' + path, {
      method, cache: 'no-store',
      headers: { apikey: adminKey, 'Content-Type': 'application/json',
        ...(!adminKey.startsWith('sb_secret_') ? { Authorization: 'Bearer ' + adminKey } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    return response;
  }
  return {
    async resetStaffPassword(id, email, password) {
      const path = 'users/' + encodeURIComponent(id);
      const response = await authAdmin(path);
      if (response.status === 404) requireThat(false, 'Staff account not found.', 404);
      requireThat(response.ok, 'Could not verify the staff account. Try again.', 503);
      const account = await response.json();
      requireThat(account.id === id && account.email === email && account.app_metadata?.scanserve_login === email,
        'This account uses email recovery.', 409);
      const saved = await authAdmin(path, { password }, 'PUT');
      requireThat(saved.status < 500, 'Could not save the password. Try again.', 503);
      requireThat(saved.ok, 'Choose a different password and try again.');
    },
    async staffAccount(email, password) {
      const managedId = email.endsWith(staffAccountDomain);
      const existing = async () => {
        for (let page = 1; page <= 20; page++) {
          const response = await authAdmin('users?' + new URLSearchParams({ page, per_page: 100, filter: email }));
          requireThat(response.ok, 'Could not look up the staff account. Try again.', 503);
          const { users } = await response.json();
          const match = users.find(user => user.email?.toLowerCase() === email);
          if (match || users.length < 100) return match;
        }
        requireThat(false, 'Could not verify whether the staff account already exists.', 503);
      };
      const match = await existing();
      if (match) {
        requireThat(!managedId || match.app_metadata?.scanserve_login === email, 'This user ID is unavailable. Choose another ID.', 409);
        requireThat(!password, 'This account already exists. Leave Password blank to assign its role.', 409);
        return match.id;
      }
      requireThat(password.length >= 10 && password.length <= 128, 'A new account needs a password of 10 to 128 characters.');
      const response = await authAdmin('users', { email, password, email_confirm: true,
        ...(managedId ? { app_metadata: { scanserve_login: email } } : {}) });
      const result = await response.json();
      if (response.ok && result.id) return result.id;
      requireThat(!['email_exists', 'user_already_exists'].includes(result.error_code || result.code),
        'This account already exists. Leave Password blank to assign its role.', 409);
      requireThat(response.status < 500, 'Could not create the staff account. Try again.', 503);
      requireThat(false, 'Could not create the staff account. Check the email and choose a stronger password.');
    },
    async login(input, demo, resolvedEmail) {
      const email = resolvedEmail || clean(input.email, 254).toLowerCase();
      const password = typeof input.password === 'string' ? input.password : '';
      requireThat(email.includes('@') && password.length > 0 && password.length <= 256, 'Enter a valid email and password.');
      if (demo && demoSecret) {
        requireThat(Object.hasOwn(demoRoles, email) && password === demoPassword, 'Invalid credentials.', 401);
        const value = Buffer.from(JSON.stringify({ email, exp: Date.now() + ttl * 1000 })).toString('base64url');
        return { token: 'demo.' + value + '.' + sign(value), maxAge: ttl, id: email, role: demoRoles[email] };
      }
      const response = await supabase('token?grant_type=password', null, { email, password });
      const data = await response.json();
      requireThat(response.ok && data.access_token, data.error_code === 'email_not_confirmed'
        ? 'Confirm your email address before signing in.'
        : resolvedEmail ? 'The user ID and password did not match.'
          : 'The email and password did not match. You can reset your password below.', 401);
      return { token: data.access_token, maxAge: Number(data.expires_in) || ttl, id: data.user?.id };
    },
    async register(input) {
      const email = clean(input.email, 254).toLowerCase();
      const password = typeof input.password === 'string' ? input.password : '';
      requireThat(email.includes('@') && !email.endsWith(staffAccountDomain) && password.length >= 10 && password.length <= 128, 'Use a valid email and a password of at least 10 characters.');
      const response = await supabase('signup', null, { email, password });
      requireThat(response.ok, 'Registration could not be completed.');
    },
    async requestRecovery(input, verifier, redirectTo) {
      const email = clean(input.email, 254).toLowerCase();
      requireThat(email.includes('@') && !email.endsWith(staffAccountDomain), 'Enter a valid email address.');
      const codeChallenge = createHash('sha256').update(verifier).digest('base64url');
      const response = await supabase('recover?' + new URLSearchParams({ redirect_to: redirectTo }), null, {
        email, code_challenge: codeChallenge, code_challenge_method: 's256'
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        requireThat(error.error_code !== 'over_email_send_rate_limit',
          'The reset email limit has been reached. Wait before requesting another link.', 429);
        requireThat(error.error_code !== 'over_request_rate_limit',
          'Too many reset requests. Wait before trying again.', 429);
        requireThat(false, 'Could not send a password reset email. Try again later.', 503);
      }
    },
    async resetPassword(input, verifier) {
      const code = typeof input.code === 'string' ? input.code : '';
      const password = typeof input.password === 'string' ? input.password : '';
      requireThat(/^[A-Za-z0-9_-]{16,160}$/.test(code) && /^[A-Za-z0-9_-]{43}$/.test(verifier || ''),
        'Open the reset link in the same browser that requested it, or request a new link.');
      requireThat(password.length >= 10 && password.length <= 128, 'Use a password between 10 and 128 characters.');
      const response = await supabase('token?grant_type=pkce', null, { auth_code: code, code_verifier: verifier });
      const result = await response.json();
      requireThat(response.ok && typeof result.access_token === 'string',
        'This reset link expired or was already used. Request a new link.');
      const saved = await supabase('user', result.access_token, { password }, 'PUT');
      requireThat(saved.ok, 'The password could not be saved. Request a new link and try a different password.');
      const { id } = await saved.json();
      return { id, token: result.access_token, maxAge: Number(result.expires_in) || ttl };
    },
    async user(token, demo) {
      if (!token) return null;
      if (token.startsWith('demo.')) {
        if (!demo || !demoSecret) return null;
        const [, value, signature, extra] = token.split('.');
        if (!value || !signature || extra) return null;
        const candidate = Buffer.from(signature);
        const expected = Buffer.from(sign(value));
        if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) return null;
        const { email, exp } = JSON.parse(Buffer.from(value, 'base64url').toString());
        if (exp > Date.now() && Object.hasOwn(demoRoles, email)) return { id: email, role: demoRoles[email] };
        return null;
      }
      if (!supabaseUrl || !anonKey) return null;
      const response = await supabase('user', token);
      if (!response.ok) return null;
      const { id } = await response.json();
      return id ? { id } : null;
    }
  };
}
