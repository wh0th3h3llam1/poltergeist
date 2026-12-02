// Minimal hash router. No dependency: reads location.hash, re-renders on
// 'hashchange'. Routes:
//   #/                       -> { name: 'home' }
//   #/run/:runId             -> { name: 'run', runId }
//   #/compare/:a/:b          -> { name: 'compare', a, b }
// Unknown hashes fall back to home.

import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'run'; runId: string }
  | { name: 'compare'; a: string; b: string }
  | { name: 'notfound'; hash: string };

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, '');
  const parts = h.split('/').filter(Boolean); // ['run','id'] etc.
  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'run' && parts[1]) {
    return { name: 'run', runId: decodeURIComponent(parts.slice(1).join('/')) };
  }
  if (parts[0] === 'compare' && parts[1] && parts[2]) {
    return {
      name: 'compare',
      a: decodeURIComponent(parts[1]),
      b: decodeURIComponent(parts[2]),
    };
  }
  if (h === '' || h === '/') return { name: 'home' };
  return { name: 'notfound', hash: h };
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function href(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'run':
      return `#/run/${encodeURIComponent(route.runId)}`;
    case 'compare':
      return `#/compare/${encodeURIComponent(route.a)}/${encodeURIComponent(route.b)}`;
    default:
      return '#/';
  }
}
