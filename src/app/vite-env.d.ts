/// <reference types="vite/client" />

declare module '../visualizations/**/*.js' {
  const VizClass: new (container: HTMLElement, options?: Record<string, unknown>) => {
    mount?: () => Promise<void> | void;
    dispose?: () => void;
  };
  export default VizClass;
}

declare module '../../visualizations/**/*.js' {
  const VizClass: new (container: HTMLElement, options?: Record<string, unknown>) => {
    mount?: () => Promise<void> | void;
    dispose?: () => void;
  };
  export default VizClass;
}
