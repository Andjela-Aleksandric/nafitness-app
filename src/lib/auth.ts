import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { TERMS_VERSION } from "@/lib/authentication/terms";
import { createClient } from "@/lib/supabase/server";

export interface Viewer {
  userId: string;
  email: string;
  role: "coach" | "client";
  fullName: string | null;
  phone: string | null;
  client: { id: string; full_name: string; status: string; start_date: string; phone_e164: string | null; birth_date: string | null } | null;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Who is signed in. The middleware has already checked this request's token with Supabase Auth
 * (and refreshed it), so pages read it from the cookie instead of asking Supabase Auth again.
 * Every query still sends this token, so the database rejects a token that is not genuine.
 * Falls back to Supabase Auth when the cookie cannot be read.
 */
async function currentUser(supabase: Supabase): Promise<{ id: string; email: string | null } | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const claims = JSON.parse(Buffer.from(part, "base64").toString("utf8")) as { sub?: string; email?: string; exp?: number };
      if (claims.sub && (!claims.exp || claims.exp * 1000 > Date.now())) return { id: claims.sub, email: claims.email ?? null };
    }
  } catch { /* fall through to Supabase Auth */ }
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { id: user.id, email: user.email ?? null } : null;
}

/** The signed-in user with role and (for clients) their client record. Cached per request. */
export const getAuthenticatedViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const user = await currentUser(supabase);
  if (!user) return null;
  // Both lookups at once: a coach simply has no client row.
  const [{ data: profile }, { data: clientRow }] = await Promise.all([
    supabase.from("profiles").select("id, role, full_name, email, phone").eq("id", user.id).maybeSingle(),
    supabase.from("clients").select("id, full_name, status, start_date, phone_e164, birth_date").eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profile) return null;
  const client: Viewer["client"] = profile.role === "client" ? clientRow ?? null : null;
  return {
    userId: user.id,
    email: user.email ?? profile.email ?? "",
    role: profile.role,
    fullName: profile.full_name ?? client?.full_name ?? null,
    phone: profile.phone,
    client,
  };
});

export const hasAcceptedTerms = cache(async (): Promise<boolean> => {
  const viewer = await getAuthenticatedViewer();
  if (viewer?.role !== "client" || !viewer.client) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.from("client_terms_acceptances")
    .select("version").eq("client_id", viewer.client.id).eq("version", TERMS_VERSION).maybeSingle();
  return !error && !!data;
});

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const viewer = await getAuthenticatedViewer();
  if (viewer?.client && !await hasAcceptedTerms()) return null;
  return viewer;
});

export async function requireCoach(): Promise<Viewer> {
  const v = await getAuthenticatedViewer();
  if (!v) redirect("/prijava");
  if (v.role !== "coach") redirect("/klijent");
  return v;
}

export async function requireClient(): Promise<Viewer & { client: NonNullable<Viewer["client"]> }> {
  const v = await getAuthenticatedViewer();
  if (!v) redirect("/prijava");
  if (v.role === "coach") redirect("/trener");
  if (!v.client) redirect("/bez-pristupa");
  if (!await hasAcceptedTerms()) redirect("/uslovi");
  return v as Viewer & { client: NonNullable<Viewer["client"]> };
}

/** For server actions: throws instead of redirecting. */
export async function assertCoach(): Promise<Viewer> {
  const v = await getViewer();
  if (!v || v.role !== "coach") throw new Error("forbidden");
  return v;
}

export async function assertClient(): Promise<Viewer & { client: NonNullable<Viewer["client"]> }> {
  const v = await getViewer();
  if (!v || v.role !== "client" || !v.client) throw new Error("forbidden");
  return v as Viewer & { client: NonNullable<Viewer["client"]> };
}
