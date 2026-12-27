import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CopyableInput } from "@/components/CopyableInput";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PROFILE_LOGIN_LINK_REMINDER_MS, PROFILE_LOGIN_LINK_SHOWN_KEY, TOKEN_KEY } from "@/constants";
import { buildAuthLink } from "@/features/accounts/links";
import { parseJwtIat } from "@/utils/jwt";

const DISPLAY_SECONDS = 15;

export function ProfileLoginLinkDialog({ userId, canUseBot }: { userId: number; canUseBot: boolean }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");

  useEffect(() => {
    const storageKey = `${PROFILE_LOGIN_LINK_SHOWN_KEY}:${userId}`;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    const issuedAt = parseJwtIat(token)?.getTime() ?? 0;
    const lastShownAt = Number(sessionStorage.getItem(storageKey) || 0);
    const lastShownTokenAt = Number(sessionStorage.getItem(`${storageKey}:iat`) || 0);
    if (lastShownAt && Date.now() - lastShownAt < PROFILE_LOGIN_LINK_REMINDER_MS && issuedAt === lastShownTokenAt) return;
    setLink(buildAuthLink(token));
    setOpen(true);
    sessionStorage.setItem(storageKey, String(Date.now()));
    sessionStorage.setItem(`${storageKey}:iat`, String(issuedAt));
  }, [userId]);

  const [seconds, setSeconds] = useState(DISPLAY_SECONDS);
  useEffect(() => {
    if (!open) return;
    const deadline = Date.now() + DISPLAY_SECONDS * 1000;
    setSeconds(DISPLAY_SECONDS);
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) setOpen(false);
    }, 200);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!link) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="top-0! left-0! h-dvh w-screen! max-w-none! translate-x-0! translate-y-0! place-items-center overflow-y-auto rounded-none border-0 p-4 sm:max-w-none!"
        showCloseButton={false}
      >
        <div className="w-full max-w-lg space-y-5">
          <DialogHeader>
            <DialogTitle>Сохраните ссылку для входа</DialogTitle>
            <DialogDescription>По этой ссылке можно открыть профиль снова, в том числе в другом браузере. {canUseBot && "Если Telegram привязан, командой /login в боте можно заменить ссылку для входа."}</DialogDescription>
          </DialogHeader>
          <CopyableInput value={link} label="Ваша ссылка" />
          <div className="space-y-2 text-muted-foreground">
            <p className="text-sm tabular-nums">Окно закроется через {seconds} с</p>
            <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-current/15">
              <div data-slot="banner-progress" className="h-full w-full origin-left bg-current/80"
                style={{ animationDuration: `${DISPLAY_SECONDS}s` }} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full sm:w-auto" onClick={() => setOpen(false)}>
              Перейти в профиль
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
