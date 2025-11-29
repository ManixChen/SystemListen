/// <reference types="vite/client" />

import { ElectronAPI } from '../electron/preload/preload';

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

