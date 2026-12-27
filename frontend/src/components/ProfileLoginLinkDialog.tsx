import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CopyableInput } from "@/components/CopyableInput";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PROFILE_LOGIN_LINK_REMINDER_MS, PROFILE_LOGIN_LINK_SHOWN_KEY, TOKEN_KEY } from "@/constants";
import { buildAuthLink } from "@/features/accounts/links";
import { autoRenewTokenIfNeeded } from "@/utils/tokenAutoRenew";
import { parseJwtIat } from "@/utils/jwt";

export function ProfileLoginLinkDialog({ userId, role }: { userId: number; role: string }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");

  useEffect(() => {
    const storageKey = `${PROFILE_LOGIN_LINK_SHOWN_KEY}:${userId}`;
    let cancelled = false;
    void (async () => {
      try {
        await autoRenewTokenIfNeeded(role);
      } catch {
        return;
      }
      if (cancelled) return;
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
    })();
    return () => { cancelled = true; };
  }, [role, userId]);

  if (!link) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="top-0! left-0! h-dvh w-screen! max-w-none! translate-x-0! translate-y-0! place-items-center overflow-y-auto rounded-none border-0 p-4 sm:max-w-none!" showCloseButton={false}>
        <div className="w-full max-w-lg space-y-5">
          <DialogHeader>
            <DialogTitle>Сохраните ссылку для входа</DialogTitle>
            <DialogDescription>По этой ссылке можно открыть профиль снова, в том числе в другом браузере. {role !== "superuser" ? "Она обновляется раз в 30 дней." : null}</DialogDescription>
          </DialogHeader>
          <CopyableInput value={link} label="Ваша ссылка" />
          <DialogFooter>
            <Button className="w-full sm:w-auto" onClick={() => setOpen(false)}>Перейти в профиль</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
