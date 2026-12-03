import { hostedApi } from '../../../server/hosted.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = hostedApi;

export async function POST(request: Request) {
  const action = new URL(request.url).pathname;
  if (action === '/api/register') {
    return Response.json({ error: 'Guest accounts are unavailable. Scan your table QR to order.' }, { status: 404 });
  }
  if (action === '/api/login') {
    const input = await request.clone().json().catch(() => null);
    if (!input || typeof input.loginId !== 'string' || !input.loginId.trim() || input.guest === true) {
      return Response.json({ error: 'Sign in with the email or user ID assigned by your restaurant.' }, { status: 400 });
    }
  }
  return hostedApi(request);
}
