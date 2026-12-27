import { ApiError } from "@/shared/api/client";
import { Spinner } from "@/components/ui/spinner";
import { AlertCircle, Send } from "lucide-react";
import { useEffect, useState, type FormEvent, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";

import { registerUser, validateRegistrationCode } from "@/features/accounts/api";
import { buildAuthLink } from "@/features/accounts/links";
import { useAuth } from "@/auth";
import { AuthPageShell } from "@/components/AuthPageShell";
import { MARK_MAX_LENGTH, TOKEN_KEY, USERNAME_HINT, USERNAME_MAX_LENGTH, USERNAME_PATTERN } from "@/constants";
import { RegistrationContactMode, type RegistrationContactMode as RegistrationContactModeType } from "@/enums";
import { BADGE_STYLES } from "@/lib/badge-styles";

const TELEGRAM_BUTTON_CLASS = "bg-[#0B78A8] text-white hover:bg-[#08658E] focus-visible:ring-[#0B78A8]/40";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = {
  username?: string;
  mark?: string;
  telegram?: string;
};

function validateUsername(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Введите username";
  }
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return `Не более ${USERNAME_MAX_LENGTH} символов`;
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return "Только латинские буквы и цифры";
  }
  return undefined;
}

function validateMark(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Укажите e-mail";
  if (trimmed.length > MARK_MAX_LENGTH) return `Не более ${MARK_MAX_LENGTH} символов`;
  if (!EMAIL_PATTERN.test(trimmed)) return "Укажите корректный e-mail";
  return undefined;
}

function buildRegistrationBotStart(code: string, usernameValue: string): string {
  const trimmed = usernameValue.trim();
  const withName = `r_${trimmed}_${code}`;
  if (USERNAME_PATTERN.test(trimmed) && withName.length <= 64) {
    return withName;
  }
  return `register_${code}`;
}

export function RegisterPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get("code")?.trim() || "";
  const telegramCode = searchParams.get("telegram_code")?.trim() || "";
  const usernameFromBot = searchParams.get("username")?.trim() || "";

  const [validating, setValidating] = useState(true);
  const [codeValid, setCodeValid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState(usernameFromBot);
  const [mark, setMark] = useState("");
  const [contactMode, setContactMode] = useState<RegistrationContactModeType>(RegistrationContactMode.Telegram);
  const [botUrl, setBotUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (user) {
      navigate("/profile", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (telegramCode) setContactMode(RegistrationContactMode.Telegram);
  }, [telegramCode]);

  useEffect(() => {
    if (usernameFromBot) setUsername(usernameFromBot);
  }, [usernameFromBot]);

  const registrationBotUrl = (() => {
    if (!botUrl || !/^[A-Za-z0-9_-]{1,48}$/.test(code)) return "";
    try {
      const url = new URL(botUrl);
      url.searchParams.set("start", buildRegistrationBotStart(code, username));
      return url.toString();
    } catch {
      return "";
    }
  })();

  useEffect(() => {
    if (!code) {
      setValidating(false);
      setCodeValid(false);
      toast.error("Недействительная ссылка для регистрации", { id: "registration-code" });
      return;
    }

    let cancelled = false;

    void (async () => {
      setValidating(true);

      try {
        const result = await validateRegistrationCode(code);
        if (cancelled) {
          return;
        }

        setCodeValid(result.valid);
        setBotUrl(result.telegram_bot_url);
        if (!result.telegram_bot_url && !telegramCode) setContactMode(RegistrationContactMode.Contact);
        if (!result.valid) {
          toast.error("Код регистрации недействителен или истёк", { id: "registration-code" });
        }
      } catch {
        if (!cancelled) {
          setCodeValid(false);
        }
      } finally {
        if (!cancelled) {
          setValidating(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, telegramCode]);

  const openTelegramBot = (event: MouseEvent<HTMLAnchorElement>) => {
    const usernameError = validateUsername(username);
    if (usernameError) {
      event.preventDefault();
      setFieldErrors((current) => ({ ...current, username: usernameError, telegram: undefined }));
      toast.error(usernameError);
      document.getElementById("username")?.focus();
    }
  };

  const switchContactMode = (mode: RegistrationContactModeType) => {
    setContactMode(mode);
    setFieldErrors((current) => ({ ...current, mark: undefined, telegram: undefined }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || !codeValid) {
      return;
    }

    const nextFieldErrors: FieldErrors = {
      username: validateUsername(username),
      mark: contactMode === RegistrationContactMode.Contact ? validateMark(mark) : undefined,
      telegram: contactMode === RegistrationContactMode.Telegram && !telegramCode
        ? "Сначала откройте бота и перейдите по ссылке или выберите контакт для связи"
        : undefined,
    };

    setFieldErrors(nextFieldErrors);

    if (Object.values(nextFieldErrors).some(Boolean)) {
      toast.error(Object.values(nextFieldErrors).filter(Boolean).join(". "));
      if (nextFieldErrors.username) document.getElementById("username")?.focus();
      else if (nextFieldErrors.mark) document.getElementById("mark")?.focus();
      return;
    }

    setLoading(true);
    let createdToken = "";

    try {
      createdToken = await registerUser({
        code,
        username: username.trim(),
        mark: contactMode === RegistrationContactMode.Contact ? mark.trim() : "",
        telegram_code: contactMode === RegistrationContactMode.Telegram ? telegramCode : undefined,
      });
      localStorage.setItem(TOKEN_KEY, createdToken);
      if (contactMode === RegistrationContactMode.Telegram && telegramCode) {
        toast.success("Telegram привязан");
      }
      await login(createdToken);
      navigate("/profile", { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.detail && telegramCode) {
        setFieldErrors({ telegram: error.detail });
      }
      if (createdToken) {
        window.location.replace(buildAuthLink(createdToken));
      } else {
        setLoading(false);
      }
    }
  };

  return (
    <AuthPageShell title="Регистрация">
      <Card>
        <CardContent>
          {validating ? (
            <div className="grid min-h-[120px] place-items-center">
              <Spinner className="size-6 text-muted-foreground" />
            </div>
          ) : !codeValid ? (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Регистрация недоступна</AlertTitle>
              <AlertDescription>Проверьте ссылку для регистрации.</AlertDescription>
            </Alert>
          ) : (
            <form id="register-form" noValidate onSubmit={onSubmit}>
              <FieldGroup>
                <Field data-invalid={Boolean(fieldErrors.username)}>
                  <FieldLabel htmlFor="username">Username</FieldLabel>
                  <Input
                    id="username"
                    name="username"
                    spellCheck={false}
                    placeholder="Alex"
                    autoComplete="username"
                    maxLength={USERNAME_MAX_LENGTH}
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    aria-invalid={Boolean(fieldErrors.username)}
                  />
                  <FieldDescription>{USERNAME_HINT}</FieldDescription>
                  {fieldErrors.username ? <FieldError>{fieldErrors.username}</FieldError> : null}
                </Field>

                {contactMode === RegistrationContactMode.Telegram ? (
                  <Field aria-label="Привязка Telegram" data-invalid={Boolean(fieldErrors.telegram)}>
                    {telegramCode ? (
                      <div className="flex flex-col gap-2">
                        <Badge variant="outline" className={BADGE_STYLES.success}>Ссылка от бота получена</Badge>
                        {registrationBotUrl ? (
                          <a
                            href={registrationBotUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                            onClick={openTelegramBot}
                          >
                            Получить новую ссылку
                          </a>
                        ) : null}
                        <button type="button" className="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                          onClick={() => switchContactMode(RegistrationContactMode.Contact)}>Указать e-mail вместо Telegram</button>
                      </div>
                    ) : registrationBotUrl ? (
                      <div className="flex flex-col items-start gap-2">
                        <Button asChild className={TELEGRAM_BUTTON_CLASS}>
                          <a href={registrationBotUrl} target="_blank" rel="noopener noreferrer" onClick={openTelegramBot}>
                            <Send data-icon="inline-start" />
                            Привязать Telegram
                          </a>
                        </Button>
                        <button type="button" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                          onClick={() => switchContactMode(RegistrationContactMode.Contact)}>Указать e-mail вместо Telegram</button>
                      </div>
                    ) : null}
                    {fieldErrors.telegram ? <FieldError>{fieldErrors.telegram}</FieldError> : null}
                  </Field>
                ) : (
                  <Field data-invalid={Boolean(fieldErrors.mark)}>
                    <FieldLabel htmlFor="mark">Электронная почта</FieldLabel>
                    <Input
                      id="mark"
                      name="mark"
                      type="email"
                      spellCheck={false}
                      placeholder="name@example.com"
                      autoComplete="email"
                      maxLength={MARK_MAX_LENGTH}
                      required
                      value={mark}
                      onChange={(event) => setMark(event.target.value)}
                      aria-invalid={Boolean(fieldErrors.mark)}
                    />
                    {fieldErrors.mark ? <FieldError>{fieldErrors.mark}</FieldError> : null}
                    {registrationBotUrl || telegramCode ? (
                      <button type="button" className="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                        onClick={() => switchContactMode(RegistrationContactMode.Telegram)}>Привязать Telegram вместо e-mail</button>
                    ) : null}
                  </Field>
                )}
              </FieldGroup>
            </form>
          )}
        </CardContent>
        {!validating && codeValid ? (
          <CardFooter>
            <Button type="submit" form="register-form" disabled={loading} className="w-full">
              {loading ? "Регистрация…" : "Зарегистрироваться"}
            </Button>
          </CardFooter>
        ) : null}
      </Card>
    </AuthPageShell>
  );
}
