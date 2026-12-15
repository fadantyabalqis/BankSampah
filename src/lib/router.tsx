import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

interface RouterLocationState {
  pathname: string;
  search: string;
  hash: string;
}

interface RouterContextValue {
  location: RouterLocationState;
  push: (to: string) => void;
  replace: (to: string) => void;
  back: () => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function readWindowLocation(): RouterLocationState {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '', hash: '' };
  }
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  };
}

let pendingHashTimer: number | null = null;

function scrollToHashOrTop(hash: string) {
  if (typeof window === 'undefined') return;
  if (pendingHashTimer !== null) {
    window.clearTimeout(pendingHashTimer);
    pendingHashTimer = null;
  }
  if (!hash) {
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  const id = hash.replace(/^#/, '');
  let attempts = 0;
  const maxAttempts = 12;

  const tryScroll = () => {
    const el = document.getElementById(id);
    if (el) {
      pendingHashTimer = null;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    attempts += 1;
    if (attempts < maxAttempts) {
      pendingHashTimer = window.setTimeout(tryScroll, 50);
    } else {
      pendingHashTimer = null;
    }
  };

  pendingHashTimer = window.setTimeout(tryScroll, 40);
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [location, setLocation] = useState<RouterLocationState>(() =>
    readWindowLocation(),
  );

  useEffect(() => {
    const onPopState = () => {
      const next = readWindowLocation();
      setLocation(next);
      scrollToHashOrTop(next.hash);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, replaceMode: boolean) => {
    if (typeof window === 'undefined') return;
    const url = new URL(to, window.location.origin);
    const nextHref = `${url.pathname}${url.search}${url.hash}`;
    const prevPath = window.location.pathname;
    if (replaceMode) {
      window.history.replaceState({}, '', nextHref);
    } else {
      window.history.pushState({}, '', nextHref);
    }
    const nextLoc = {
      pathname: url.pathname || '/',
      search: url.search || '',
      hash: url.hash || '',
    };
    setLocation(nextLoc);
    if (prevPath !== nextLoc.pathname || nextLoc.hash) {
      scrollToHashOrTop(nextLoc.hash);
    }
  }, []);

  const push = useCallback((to: string) => navigate(to, false), [navigate]);
  const replace = useCallback((to: string) => navigate(to, true), [navigate]);
  const back = useCallback(() => {
    if (typeof window !== 'undefined') window.history.back();
  }, []);

  const value = useMemo(
    () => ({ location, push, replace, back }),
    [location, push, replace, back],
  );

  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
};

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter harus digunakan di dalam RouterProvider');
  }
  return {
    push: ctx.push,
    replace: ctx.replace,
    back: ctx.back,
  };
}

export function usePathname(): string {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('usePathname harus digunakan di dalam RouterProvider');
  }
  return ctx.location.pathname;
}

export function useSearchParams(): URLSearchParams {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useSearchParams harus digunakan di dalam RouterProvider');
  }
  return useMemo(() => new URLSearchParams(ctx.location.search), [ctx.location.search]);
}

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  replace?: boolean;
}

export const Link: React.FC<LinkProps> = ({
  href,
  replace: replaceMode = false,
  onClick,
  children,
  ...rest
}) => {
  const ctx = useContext(RouterContext);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    if (href.startsWith('http://') || href.startsWith('https://')) {
      return;
    }
    e.preventDefault();
    if (ctx) {
      if (replaceMode) {
        ctx.replace(href);
      } else {
        ctx.push(href);
      }
    }
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
};

export default Link;
