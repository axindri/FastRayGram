type TelegramWebApp = {
  initData?: string;
  ready?: () => void;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramInitData(): string {
  return window.Telegram?.WebApp?.initData?.trim() || "";
}

export function isTelegramMiniApp(): boolean {
  return Boolean(getTelegramInitData());
}

export function initTelegramWebApp(): void {
  window.Telegram?.WebApp?.ready?.();
}
