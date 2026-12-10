type CoreModule = Record<string, (...args: any[]) => Promise<any>>;

let corePromise: Promise<CoreModule> | null = null;

export const Core = (): Promise<CoreModule> => {
  if (!corePromise) corePromise = import('grapevne-core') as unknown as Promise<CoreModule>;
  return corePromise;
};
