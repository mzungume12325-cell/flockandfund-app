// Sign-in link into B1Admin that carries the user's session across.
// Returns "" when no admin address is configured, so callers hide the link instead of crashing the page
// (a build without NEXT_PUBLIC_B1ADMIN_ROOT took down the More screen for staff, 2026-12-14).
export const adminLoginUrl = (adminRoot: string | undefined, churchId: string, jwt: string, returnUrl = "/") => {
  if (!adminRoot || !/^https?:\/\//i.test(adminRoot)) return "";
  // Append rather than resolve "/login", which would drop a path root like https://domain.net/admin.
  const url = new URL(adminRoot.replace(/\/+$/, "") + "/login");
  url.searchParams.set("churchId", churchId);
  url.searchParams.set("returnUrl", returnUrl);
  url.hash = "jwt=" + encodeURIComponent(jwt);
  return url.toString();
};
