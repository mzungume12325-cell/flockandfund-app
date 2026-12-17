import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const dynamic = "force-dynamic";

// Flock & Fund: one sign-in for the whole site. The stock page here carried B1's logo, a Register link and ChurchApps
// links; the member app's sign-in (/mobile/login) is ours. Every query value (returnUrl, churchId, action) goes along.
export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (Array.isArray(value)) value.forEach((v) => query.append(key, v));
    else if (typeof value === "string") query.set(key, value);
  }
  const qs = query.toString();
  redirect("/mobile/login" + (qs ? "?" + qs : ""));
}
