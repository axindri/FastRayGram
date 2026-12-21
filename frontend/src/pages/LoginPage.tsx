import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

import { ApiError } from "@/api";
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

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token.trim()) {
      setFieldError("Введите токен");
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
                <Input id="token" type="password" autoComplete="current-password" value={token} onChange={(event) => setToken(event.target.value)} aria-invalid={Boolean(fieldError)} />
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter>
          <Button type="submit" form="login-form" disabled={loading} className="w-full">
            {loading ? "Вход…" : "Войти"}
          </Button>
        </CardFooter>
      </Card>

    </AuthPageShell>
  );
}
