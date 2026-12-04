const oldSlug = 'scanserve-ph';
const brandedSlug = 'kusinaflow';
const oldHost = 'scanserve-ph.vercel.app';
const brandedOrigin = 'https://kusinaflow.vercel.app';
export const guestCookie = 'scanserve_guest';

export function publicRestaurantSlug(configuredSlug) {
  return configuredSlug === oldSlug ? brandedSlug : configuredSlug;
}

export function storedRestaurantSlug(requestedSlug, configuredSlug) {
  return configuredSlug === oldSlug && requestedSlug === brandedSlug ? oldSlug : requestedSlug;
}

export function renamedRestaurantLink(path, query, configuredSlug) {
  if (configuredSlug !== oldSlug) return null;

  const renamePath = value => value.replace(/^\/(staff|r|restaurant)\/scanserve-ph(?=\/|$)/, '/$1/' + brandedSlug);
  const pathname = renamePath(path);
  const params = new URLSearchParams(query);
  let changed = pathname !== path;
  if (params.get('restaurant') === oldSlug) {
    params.set('restaurant', brandedSlug);
    changed = true;
  }
  const next = params.get('next');
  if (next && renamePath(next) !== next) {
    params.set('next', renamePath(next));
    changed = true;
  }
  if (!changed) return null;
  return pathname + (params.size ? '?' + params : '');
}

export function restaurantRedirect(path, query, configuredSlug, host, hasGuestSession) {
  const renamed = renamedRestaurantLink(path, query, configuredSlug);
  if (configuredSlug !== oldSlug || host !== oldHost) return renamed;

  const tablePage = /^\/(?:r|restaurant)\//.test(path);
  const guestSignIn = ['/login', '/register'].includes(path) && /^\/restaurant\//.test(query.get('next') ?? '');
  const recovery = path === '/reset-password' || (['/', '/login', '/forgot-password'].includes(path) && query.has('code'));
  // Existing browsers still need their old-origin cookies for orders and recovery.
  if (recovery || (hasGuestSession && (tablePage || guestSignIn))) return renamed;

  return brandedOrigin + (renamed ?? path + (query.size ? '?' + query : ''));
}
