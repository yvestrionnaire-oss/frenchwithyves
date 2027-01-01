import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, ArrowLeft } from "lucide-react";
import heroPhoto from "@/assets/yves-hero.jpg";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Seo } from "@/components/Seo";

// Base URL used for auth email links (confirmation, password reset).
// Always the production site in production builds, so links never point at
// localhost or a preview/backup origin. Falls back to the current origin only
// during local development (localhost), where that is what we want.
const AUTH_REDIRECT_BASE =
  typeof window !== "undefined" && window.location.hostname === "localhost"
    ? window.location.origin
    : "https://www.frenchwithyves.com";

export default function Auth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, role, loading } = useAuth();
  const initialMode = params.get("mode") === "signin" ? "signin" : "signup";
  const [mode, setMode] = useState<"signup" | "signin" | "forgot">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Already authenticated? Redirect
  useEffect(() => {
    if (loading) return;
    if (user && role) {
      const dest = role === "teacher" ? "/teacher" : "/student";
      navigate(dest, { replace: true });
    }
  }, [user, role, loading, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      if (mode === "signup") {
        const redirectUrl = `${AUTH_REDIRECT_BASE}/`;
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
        toast({
          title: "Check your email",
          description: "We sent you a confirmation link. Click it to activate your account.",
        });
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast({ title: "Welcome back!" });
      } else {
        // forgot password
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${AUTH_REDIRECT_BASE}/reset-password`,
        });
        if (error) throw error;
        toast({
          title: "Check your email",
          description: "If an account exists for that address, we sent a reset link.",
        });
        setMode("signin");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      const failTitle =
        mode === "signup" ? "Signup failed" : mode === "signin" ? "Sign in failed" : "Couldn't send reset email";
      toast({ title: failTitle, description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const heading = mode === "signup" ? "Create your account" : mode === "signin" ? "Welcome back" : "Reset your password";
  const subheading =
    mode === "signup"
      ? "Sign up, buy a lesson package with PayPal, and book your slots."
      : mode === "signin"
        ? "Sign in to view your dashboard and book lessons."
        : "Enter your email and we'll send you a link to set a new password.";

  return (
    <div className="auth">
      <style>{AUTH_CSS}</style>
      <Seo
        title={mode === "signup" ? "Sign up — French with Yves" : mode === "signin" ? "Sign in — French with Yves" : "Reset password — French with Yves"}
        description="Sign in or create an account to book private French lessons with Yves Trionnaire."
        path="/auth"
      />

      {/* Left: brand panel (navy) — hidden on small screens */}
      <aside className="auth-brand">
        <Link to="/" className="auth-logo">
          <span className="auth-mark">Y</span> French with Yves
        </Link>

        <div className="auth-brand-mid">
          <span className="auth-eyebrow">Native French teacher · DAEFLE certified</span>
          <h2 className="auth-brand-h">
            Learn French the <span className="hl">clear</span> way.
          </h2>
          <div className="auth-media">
            <img src={heroPhoto} alt="Yves Trionnaire, native French teacher" />
            <span className="auth-media-tag">Native French teacher</span>
            <div className="auth-media-badge">
              <b>5.0</b>
              <span>
                <span className="auth-star">★</span> average
                <br />
                rating
              </span>
            </div>
          </div>
        </div>

        <div className="auth-trust">
          <div className="auth-trust-item">
            <b>9,648</b>
            <span>Lessons taught</span>
          </div>
          <div className="auth-trust-item">
            <b>544</b>
            <span>Students</span>
          </div>
          <div className="auth-trust-item">
            <b>10+ yrs</b>
            <span>Experience</span>
          </div>
        </div>
      </aside>

      {/* Right: the form */}
      <main className="auth-form-side">
        <div className="auth-topbar">
          <Link to="/" className="auth-logo auth-logo-mobile">
            <span className="auth-mark">Y</span> French with Yves
          </Link>
          <Link to="/" className="auth-back">
            <ArrowLeft className="auth-back-icon" /> Back to home
          </Link>
        </div>

        <div className="auth-formwrap">
          <h1 className="auth-h">{heading}</h1>
          <p className="auth-sub">{subheading}</p>

          <form onSubmit={onSubmit} className="auth-fields">
            {mode === "signup" && (
              <div className="auth-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  className="auth-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Marie Dupont"
                />
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="auth-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>

            {mode !== "forgot" && (
              <div className="auth-field">
                <div className="auth-field-row">
                  <label htmlFor="password">Password</label>
                  {mode === "signin" && (
                    <button type="button" onClick={() => setMode("forgot")} className="auth-forgot">
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="password"
                  type="password"
                  className="auth-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="••••••••"
                />
                {mode === "signup" && <p className="auth-hint">Use at least 8 characters.</p>}
              </div>
            )}

            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="auth-spin" /> Please wait…
                </>
              ) : mode === "signup" ? (
                "Create account"
              ) : mode === "signin" ? (
                "Sign in"
              ) : (
                "Send reset link"
              )}
            </button>

            {mode === "signup" && (
              <p className="auth-consent">
                By creating an account you agree to our{" "}
                <Link to="/terms" className="auth-link">Terms</Link> and{" "}
                <Link to="/privacy" className="auth-link">Privacy Policy</Link>.
              </p>
            )}
          </form>

          <div className="auth-switch">
            {mode === "signup" ? (
              <>
                Already have an account?{" "}
                <button onClick={() => setMode("signin")} className="auth-link">
                  Sign in
                </button>
              </>
            ) : mode === "signin" ? (
              <>
                New here?{" "}
                <button onClick={() => setMode("signup")} className="auth-link">
                  Create an account
                </button>
              </>
            ) : (
              <>
                Remembered it?{" "}
                <button onClick={() => setMode("signin")} className="auth-link">
                  Back to sign in
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

const AUTH_CSS = `
.auth {
  --bg: #fcfcfa; --surface: #ffffff; --ink: #1d3557; --ink-2: #4a5a78;
  --ink-3: #8794ab; --line: #e5e8ef; --brand: #1fa10e; --brand-deep: #178a0a;
  --brand-wash: #e9f6e7; --accent: #e63946;
  min-height: 100dvh; background: var(--bg); color: var(--ink);
  display: grid; grid-template-columns: 1.05fr 1fr;
  -webkit-font-smoothing: antialiased;
}
.auth * { box-sizing: border-box; }

/* ---------- Brand panel (navy) ---------- */
.auth-brand {
  position: relative; overflow: hidden;
  background: #1d3557; color: #f4f7fb;
  padding: 40px 44px;
  display: flex; flex-direction: column; justify-content: space-between; gap: 32px;
}
.auth-brand::before {
  content: ""; position: absolute; top: -140px; right: -140px;
  width: 380px; height: 380px; border-radius: 50%;
  background: radial-gradient(closest-side, rgba(127,224,137,0.22), transparent 70%);
  pointer-events: none;
}
.auth-logo {
  position: relative; z-index: 1;
  display: inline-flex; align-items: center; gap: 10px;
  font-weight: 700; font-size: 17px; letter-spacing: -0.01em;
  color: inherit; text-decoration: none;
}
.auth-mark {
  width: 30px; height: 30px; border-radius: 50%;
  background: #1d3557; color: #fff;
  display: grid; place-items: center; font-weight: 800;
}
.auth-brand-mid { position: relative; z-index: 1; }
.auth-eyebrow {
  font-size: 12px; font-weight: 700; letter-spacing: 0.18em;
  text-transform: uppercase; color: #ff6b76;
}
.auth-brand-h {
  margin: 14px 0 26px;
  font-size: clamp(30px, 3.4vw, 44px); line-height: 1.04;
  letter-spacing: -0.035em; font-weight: 800; color: #fff; max-width: 14ch;
}
.auth-brand-h .hl { color: #ff6b76; }
.auth-media {
  aspect-ratio: 4/3; border-radius: 22px; position: relative; overflow: hidden;
  border: 1px solid rgba(255,255,255,0.14); background: rgba(127,224,137,0.12);
  max-width: 440px;
}
.auth-media img { width: 100%; height: 100%; object-fit: cover; object-position: center 25%; display: block; }
.auth-media-tag {
  position: absolute; top: 14px; left: 14px; z-index: 2;
  font-size: 11px; font-weight: 700; letter-spacing: .03em; color: #fff;
  background: rgba(0,0,0,0.42); padding: 5px 11px; border-radius: 999px;
}
.auth-media-badge {
  position: absolute; left: 14px; bottom: 14px; z-index: 3;
  background: #fff; border-radius: 14px; padding: 9px 13px;
  display: flex; align-items: center; gap: 9px;
}
.auth-media-badge b { font-size: 19px; letter-spacing: -0.02em; color: var(--ink); }
.auth-media-badge span { font-size: 11px; color: var(--ink-3); line-height: 1.15; }
.auth-star { color: var(--accent); }
.auth-trust {
  position: relative; z-index: 1;
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
  border-top: 1px solid rgba(255,255,255,0.14); padding-top: 22px;
}
.auth-trust-item b {
  display: block; font-size: 22px; font-weight: 800; letter-spacing: -0.03em; color: #fff;
}
.auth-trust-item span { font-size: 12px; color: #9fb0cd; }

/* ---------- Form side (white) ---------- */
.auth-form-side {
  display: flex; flex-direction: column;
  padding: 28px 40px 40px;
}
.auth-topbar {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
}
.auth-logo-mobile { display: none; color: var(--ink); }
.auth-back {
  display: inline-flex; align-items: center; gap: 6px;
  margin-left: auto;
  font-size: 13px; font-weight: 600; color: var(--ink-3); text-decoration: none;
  transition: color .15s;
}
.auth-back:hover { color: var(--ink); }
.auth-back-icon { width: 15px; height: 15px; }

.auth-formwrap {
  width: 100%; max-width: 400px; margin: auto;
  padding: 24px 0;
}
.auth-h {
  font-size: 30px; font-weight: 800; letter-spacing: -0.03em; color: var(--ink);
}
.auth-sub { margin-top: 8px; font-size: 15px; color: var(--ink-2); line-height: 1.5; }

.auth-fields { margin-top: 28px; display: flex; flex-direction: column; gap: 18px; }
.auth-field { display: flex; flex-direction: column; gap: 6px; }
.auth-field-row { display: flex; align-items: center; justify-content: space-between; }
.auth-field label { font-size: 13px; font-weight: 600; color: var(--ink); }
.auth-input {
  width: 100%; padding: 12px 14px;
  border: 1.5px solid var(--line); border-radius: 12px;
  font-size: 15px; color: var(--ink); background: #fff;
  transition: border-color .15s, box-shadow .15s;
}
.auth-input::placeholder { color: var(--ink-3); }
.auth-input:focus {
  outline: none; border-color: var(--brand);
  box-shadow: 0 0 0 3px var(--brand-wash);
}
.auth-hint { font-size: 12px; color: var(--ink-3); }
.auth-consent { margin-top: 14px; font-size: 12px; line-height: 1.5; color: var(--ink-3); text-align: center; }
.auth-forgot {
  font-size: 12px; font-weight: 600; color: var(--ink-3);
  background: none; border: none; cursor: pointer; padding: 0;
  transition: color .15s;
}
.auth-forgot:hover { color: var(--brand-deep); text-decoration: underline; }

.auth-submit {
  margin-top: 4px; width: 100%;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  background: var(--brand); color: #fff; border: none; cursor: pointer;
  font-weight: 700; font-size: 15px; padding: 13px; border-radius: 999px;
  transition: background .15s, opacity .15s;
}
.auth-submit:hover { background: var(--brand-deep); }
.auth-submit:disabled { opacity: .7; cursor: default; }
.auth-spin { width: 16px; height: 16px; animation: auth-spin 0.8s linear infinite; }
@keyframes auth-spin { to { transform: rotate(360deg); } }

.auth-switch { margin-top: 22px; text-align: center; font-size: 14px; color: var(--ink-2); }
.auth-link {
  font-weight: 700; color: var(--brand-deep);
  background: none; border: none; cursor: pointer; font-size: inherit; padding: 0;
}
.auth-link:hover { text-decoration: underline; }

/* ---------- Responsive ---------- */
@media (max-width: 900px) {
  .auth { grid-template-columns: 1fr; }
  .auth-brand { display: none; }
  .auth-logo-mobile { display: inline-flex; }
  .auth-form-side { padding: 22px 20px 40px; }
}
`;
