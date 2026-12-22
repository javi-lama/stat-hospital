// Proves against the running local Supabase that the seed users can sign in and nobody can sign up.
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';

const env = Object.fromEntries(
    [...execSync('supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
        .matchAll(/^(\w+)="(.*)"$/gm)].map(([, key, value]) => [key, value]),
);
// The sign-up probe would create an account wherever it is allowed: never point it elsewhere.
assert.match(env.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):/);

const post = async (path, body) => {
    const response = await fetch(`${env.API_URL}/auth/v1/${path}`, {
        method: 'POST',
        headers: { apikey: env.ANON_KEY, 'content-type': 'application/json' },
        body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
};
const password = 'stat-local-dev';

const login = await post('token?grant_type=password', { email: 'medico1@stat.test', password });
assert.equal(login.status, 200, `seed user cannot sign in: ${login.body.error_code}`);

const wrong = await post('token?grant_type=password', { email: 'medico1@stat.test', password: 'wrong-password' });
assert.equal(wrong.body.error_code, 'invalid_credentials');

const signup = await post('signup', { email: `intruder-${Date.now()}@stat.test`, password });
assert.equal(signup.body.error_code, 'signup_disabled', `public sign-up must stay closed, got ${signup.status}`);

const anonymous = await post('signup', {});
assert.ok(anonymous.status >= 400, 'anonymous sign-in must stay closed');

console.log('Local auth OK: seed users sign in, public and anonymous sign-up are closed.');
