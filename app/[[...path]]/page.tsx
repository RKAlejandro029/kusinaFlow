import { loadingMarkup } from '../../server/loading.mjs';
import { guestCookie, publicRestaurantSlug, restaurantRedirect } from '../../server/restaurant-links.mjs';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function KusinaFlow({ params, searchParams }: PageProps) {
  const { path = [] } = await params;
  const configuredSlug = process.env.RESTAURANT_SLUG ?? '';
  const restaurant = publicRestaurantSlug(configuredSlug);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, item);
  }
  const [requestHeaders, requestCookies] = await Promise.all([headers(), cookies()]);
  const replacement = restaurantRedirect('/' + path.map(encodeURIComponent).join('/'), query, configuredSlug,
    requestHeaders.get('host'), requestCookies.has(guestCookie));
  if (replacement) redirect(replacement);
  return (
    <div id="kusinaflow" data-restaurant={restaurant}
      data-cart-restaurant={restaurant !== configuredSlug ? configuredSlug : undefined}>
      <div dangerouslySetInnerHTML={{ __html: loadingMarkup(path.join('/')) }} />
      <noscript>Enable JavaScript to open the menu or kitchen screen.</noscript>
    </div>
  );
}
