import { CircleAlert } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useAccount } from "../account";
import { ScreenHeader, TextField, primaryButton } from "../ui";

// Only a path on this site, so a crafted link cannot send the shopper elsewhere after sign-in.
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/account";
}

const MIN_PASSWORD_LENGTH = 8; // server/auth.ts

type FieldName = "name" | "email" | "password";

// /sign-in signs in; /sign-in?mode=create makes a new account. Both return to ?next=.
export function SignIn() {
  const { account, signIn, signUp } = useAccount();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const creating = params.get("mode") === "create";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const refs = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  };

  if (account && !submitting) return <Navigate to={next} replace />;

  const otherMode = new URLSearchParams(params);
  if (creating) otherMode.delete("mode");
  else otherMode.set("mode", "create");

  function edit(field: FieldName, set: (value: string) => void) {
    return (value: string) => {
      set(value);
      if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
      if (formError) setFormError(null);
    };
  }

  // Switching between sign-in and create account starts the form's messages afresh.
  function switchMode() {
    setErrors({});
    setFormError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Partial<Record<FieldName, string>> = {};
    if (creating && !name.trim()) found.name = "Enter your name.";
    if (!email.trim()) found.email = "Enter your email.";
    if (!password) found.password = creating ? "Choose a password." : "Enter your password.";
    else if (creating && password.length < MIN_PASSWORD_LENGTH) {
      found.password = `Choose a password with at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    setErrors(found);
    setFormError(null);
    const first = (["name", "email", "password"] as const).find((field) => found[field]);
    if (first) {
      refs[first].current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (creating) await signUp(name.trim(), email.trim(), password);
      else await signIn(email.trim(), password);
      navigate(next, { replace: true });
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : String(caught));
      setSubmitting(false);
    }
  }

  const title = creating ? "Create account" : "Sign in";
  const heading = creating ? "Create your Basket account" : "Sign in to Basket";
  const intro =
    next === "/checkout"
      ? `${creating ? "Create an account" : "Sign in"} to check out. Your cart is kept.`
      : creating
        ? "Save your address and see your orders."
        : "See your orders and check out faster with your saved address.";

  return (
    <>
      <ScreenHeader title={title} backTo="/" backLabel="shop" />
      <main className="flex-1 px-4 pt-6 pb-8">
        <h2 className="text-[22px] leading-tight font-bold tracking-tight text-balance">{heading}</h2>
        <p className="mt-1 mb-6 text-[15px] text-pretty text-ink-secondary">{intro}</p>
        <form onSubmit={submit} noValidate aria-label={title} className="space-y-4">
          {creating && (
            <TextField
              id="name"
              label="Name"
              autoComplete="name"
              value={name}
              onChange={edit("name", setName)}
              error={errors.name}
              inputRef={refs.name}
            />
          )}
          <TextField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="name@example.com"
            value={email}
            onChange={edit("email", setEmail)}
            error={errors.email}
            inputRef={refs.email}
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            value={password}
            onChange={edit("password", setPassword)}
            hint={creating ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
            error={errors.password}
            inputRef={refs.password}
          />
          {formError && (
            <p role="alert" className="flex items-start gap-1.5 text-[14px] text-danger">
              <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden />
              {formError}
            </p>
          )}
          <button type="submit" disabled={submitting} aria-busy={submitting || undefined} className={primaryButton}>
            {submitting ? (creating ? "Creating account…" : "Signing in…") : title}
          </button>
        </form>
        <p className="mt-6 border-t border-line pt-5 text-center text-[15px] text-ink-secondary">
          {creating ? "Already have an account? " : "New to Basket? "}
          <Link
            to={`/sign-in?${otherMode}`}
            replace
            onClick={switchMode}
            className="font-semibold text-accent underline-offset-2 hover:underline"
          >
            {creating ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </main>
    </>
  );
}
