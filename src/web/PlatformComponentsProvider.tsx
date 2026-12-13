import React, { createContext, useContext, useMemo } from 'react';
import type {
  PlatformComponentsProviderProps,
  WebComponents,
  WebComponentProps,
} from '../webComponents';
import { WebFontFamilyContext } from './shared';

const WebContext = createContext<Partial<WebComponents>>({});

/**
 * Replacements apply only to descendants; nested registrations inherit
 * missing entries, and a nested provider without a `webFontFamily` keeps its
 * parent's.
 */
export function PlatformComponentsProvider({
  web,
  webFontFamily,
  children,
}: PlatformComponentsProviderProps): React.ReactElement {
  const parent = useContext(WebContext);
  const parentFontFamily = useContext(WebFontFamilyContext);
  const components = useMemo(() => {
    if (!web) return parent;
    const merged = { ...parent };
    for (const [name, implementation] of Object.entries(web)) {
      if (implementation !== undefined)
        Object.assign(merged, { [name]: implementation });
    }
    return merged;
  }, [parent, web]);
  return (
    <WebContext.Provider value={components}>
      <WebFontFamilyContext.Provider value={webFontFamily ?? parentFontFamily}>
        {children}
      </WebFontFamilyContext.Provider>
    </WebContext.Provider>
  );
}

export function useWebComponent<Name extends keyof WebComponents>(
  name: Name
): WebComponents[Name] | undefined {
  // Annotated: inferring the indexed type expands every entry's props into
  // one union, which TypeScript gives up on.
  const components: Partial<Pick<WebComponents, Name>> = useContext(WebContext);
  return components[name];
}

export function withWebComponent<Name extends keyof WebComponents>(
  name: Name,
  fallback: WebComponents[Name]
) {
  function WebComponent(props: WebComponentProps[Name]): React.ReactElement {
    // The mapped key couples each implementation to its own public props.
    const Component = (useWebComponent(name) ??
      fallback) as React.ComponentType<WebComponentProps[Name]>;
    return <Component {...props} />;
  }
  WebComponent.displayName = name;
  return WebComponent;
}
