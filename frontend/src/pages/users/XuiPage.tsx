import { RequestError } from "@/components/RequestError";
import { PageShell } from "@/components/PageShell";
import { useState } from "react";
import { toast } from "sonner";

import { ApiError } from "@/shared/api/client";
import { deleteXuiClient, fetchXuiClient, resetXuiClientTraffic, updateXuiClient } from "@/features/subscriptions/api";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LookupActionForm } from "@/components/LookupActionForm";
import { SubscriptionNotFound } from "@/components/SubscriptionNotFound";
import { XuiClientCard } from "@/components/XuiClientCard";
import { useAppConfig } from "@/hooks/useAppConfig";
export function UsersXuiPage() {
  const { config } = useAppConfig();
  const defaultExpiryDays = config?.default_expiry_time_days ?? 30;
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [getLoading, setGetLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [client, setClient] = useState<Awaited<ReturnType<typeof fetchXuiClient>> | null>(null);
  const [searchAttempted, setSearchAttempted] = useState(false);
  const [lookupError, setLookupError] = useState(false);

  const reloadClient = async (username: string) => {
    setClient(await fetchXuiClient(username));
  };

  const onFetch = async () => {
    const username = email.trim();
    if (!username) {
      setEmailError("Введите имя пользователя");
      toast.error("Введите имя пользователя");
      return;
    }

    setEmailError("");
    setGetLoading(true);
    setClient(null);
    setSearchAttempted(false);
    setLookupError(false);

    try {
      await reloadClient(username);
      setSearchAttempted(true);
    } catch (error) {
      setClient(null);
      setLookupError(!(error instanceof ApiError && error.status === 404));
      setSearchAttempted(true);
    } finally {
      setGetLoading(false);
    }
  };

  const onDelete = async (username: string) => {
    setActionLoading(true);

    try {
      await deleteXuiClient(username);
      setClient(null);
      toast.success("Клиент удалён");
    } catch {
    } finally {
      setActionLoading(false);
    }
  };

  const onUpdate = async (username: string, payload: { expiry_time_days: number; enable: boolean }) => {
    setActionLoading(true);

    try {
      await updateXuiClient(username, payload);
      await reloadClient(username);
      toast.success("Клиент обновлён");
    } catch (error) {
      throw error;
    } finally {
      setActionLoading(false);
    }
  };

  const onResetTraffic = async (username: string) => {
    setActionLoading(true);

    try {
      await resetXuiClientTraffic(username);
      await reloadClient(username);
      toast.success("Трафик сброшен");
    } catch {
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <PageShell>
      <Card>
        <CardContent>
          <LookupActionForm
            label="Username"
            name="email"
            input={
              <Input
                id="email"
                placeholder="Alex"
                value={email}
                aria-invalid={Boolean(emailError)}
                onChange={(event) => setEmail(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void onFetch();
                  }
                }}
              />
            }
            loading={getLoading}
            onGet={() => void onFetch()}
          />
        </CardContent>
      </Card>
      {client ? (
        <XuiClientCard
          client={client}
          access="user"
          defaultExpiryDays={defaultExpiryDays}
          actionLoading={actionLoading}
          onUpdate={onUpdate}
          onResetTraffic={onResetTraffic}
          onDelete={onDelete}
        />
      ) : lookupError && !getLoading ? (
        <RequestError title="Не удалось загрузить XUI-клиента" onRetry={() => void onFetch()} />
      ) : searchAttempted && !getLoading ? (
        <SubscriptionNotFound embedded />
      ) : null}
    </PageShell>
  );
}
