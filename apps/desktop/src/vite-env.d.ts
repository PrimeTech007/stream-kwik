/// <reference types="vite/client" />

declare global {
  type SelectedVideoFile = {
    id: string;
    name: string;
    size: number;
    url: string;
  };

  interface Window {
    streamKwikDesktop: {
      selectVideoFile(): Promise<SelectedVideoFile | null>;
      releaseVideoFile(id: string): Promise<void>;
    };
  }
  interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string;
    readonly VITE_WEB_BASE_URL?: string;
  }
}

export {};
