

export function buildAuthLink(token: string): string {
  const url = new URL("/", window.location.origin);
  url.searchParams.set("authToken", token);
  return url.toString();
}

export function buildRegistrationLink(code: string): string {
  const url = new URL("/register", window.location.origin);
  url.searchParams.set("code", code);
  return url.toString();
}
