import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, EyeOff } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";

import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/auth";
import { AuthPageShell } from "@/components/AuthPageShell";
import { toastFetchError } from "@/utils/apiError";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [token, setToken] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [loading, setLoading] = useState(false);
  const [visible, setVisible] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token.trim()) {
      setFieldError("Введите токен");
      document.getElementById("token")?.focus();
      toast.error("Введите токен");
      return;
    }

    setFieldError("");
    setLoading(true);

    try {
      await login(token.trim());
      const from = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
      navigate(from?.pathname ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}` : "/profile", { replace: true });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setFieldError("Неверный токен");
        toast.error("Неверный токен");
      } else {
        toastFetchError(error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageShell title="Fast Ray Gram" brand>
      <Card>
        <CardHeader>
          <CardTitle>Войти</CardTitle>
          <CardDescription>Вставьте токен, который вы получили при регистрации</CardDescription>
        </CardHeader>
        <CardContent>
          <form id="login-form" onSubmit={onSubmit}>
            <FieldGroup>
              <Field data-invalid={Boolean(fieldError)}>
                <FieldLabel htmlFor="token">Токен</FieldLabel>
                <InputGroup>
                  <InputGroupInput id="token" name="token" type={visible ? "text" : "password"} autoComplete="current-password"
                    spellCheck={false} value={token} disabled={loading} onChange={(event) => { setToken(event.target.value); setFieldError(""); }}
                    aria-invalid={Boolean(fieldError)} aria-describedby={fieldError ? "token-error" : undefined} />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-sm" aria-label={visible ? "Скрыть токен" : "Показать токен"} onClick={() => setVisible((value) => !value)}>
                      {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                {fieldError ? <FieldError id="token-error">{fieldError}</FieldError> : null}
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter>
          <Button type="submit" form="login-form" disabled={loading} className="w-full">
            {loading ? <><Spinner data-icon="inline-start" /> Вход…</> : "Войти"}
          </Button>
        </CardFooter>
      </Card>

    </AuthPageShell>
  );
}
