// supabase/functions/lead-unsubscribe/index.ts
//
// Unsubscribe link in every lead email: GET (link click) or POST (RFC 8058
// one-click from Gmail/Apple Mail). Token-based, no login. Public (verify_jwt
// off in config.toml).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const page = (msg: string) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>French with Yves</title><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;background:#f6f6f1;color:#16201c;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px"><div style="max-width:420px;text-align:center"><h1 style="font-size:22px">${msg}</h1><p style="color:#4a564f">Changed your mind? Just reply to any of my emails, or visit <a href="https://frenchwithyves.com" style="color:#0a6b52">frenchwithyves.com</a>.</p></div></body>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) return page("This link isn't valid.");

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { error } = await admin
    .from("leads")
    .update({ status: "unsubscribed" })
    .eq("unsubscribe_token", token)
    .not("status", "eq", "converted");
  if (error) {
    console.error("unsubscribe failed", error);
    return page("Something went wrong — please reply to the email and I'll remove you.");
  }
  return page("You're unsubscribed. No more emails from me.");
});
