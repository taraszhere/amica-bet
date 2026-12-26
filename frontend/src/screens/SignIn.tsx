import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, type AmicaApi } from "../api/types";
import { BigLogo } from "../components/SignIn/BigLogo";
import { EyeIcon, EyeOffIcon } from "../components/SignIn/EyeIcons";
import { ExampleBet } from "../components/SignIn/ExampleBet";
import { Field } from "../components/SignIn/Field";
import "./signin.css";

type Mode = "login" | "register";
type FieldName = "email" | "displayName" | "password";
type FieldErrors = Partial<Record<FieldName, string>>;
/** What the server said, shown above the button. "emailTaken" also offers a link to log in. */
type ServerError = "" | "unauthorized" | "emailTaken" | "unreachable";

// Limits from the AuthService Smithy model.
const NAME_MAX = 50;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkFields(mode: Mode, email: string, displayName: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email) errors.email = "Enter your email.";
  else if (!EMAIL_SHAPE.test(email)) errors.email = "Enter a full email, like name@example.com.";

  if (mode === "register") {
    if (!displayName.trim()) errors.displayName = "Enter the name your friends will see.";
    else if (displayName.trim().length > NAME_MAX) errors.displayName = `Keep it to ${NAME_MAX} characters or fewer.`;
    if (password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters.`;
    else if (password.length > PASSWORD_MAX) errors.password = `Use ${PASSWORD_MAX} characters or fewer.`;
  } else if (!password) {
    // Logging in only needs a password; the server decides if it is right.
    errors.password = "Enter your password.";
  }
  return errors;
}

function serverErrorOf(e: unknown): ServerError {
  if (e instanceof ApiError && e.name === "Unauthorized") return "unauthorized";
  if (e instanceof ApiError && e.name === "EmailTaken") return "emailTaken";
  return "unreachable";
}

export function SignIn({ api, mode }: { api: AmicaApi; mode: Mode }) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<ServerError>("");
  const [busy, setBusy] = useState(false);
  const refs = {
    email: useRef<HTMLInputElement>(null),
    displayName: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  };
  const isLogin = mode === "login";

  // Switching between log in and create account keeps what was typed but drops old messages.
  useEffect(() => {
    setErrors({});
    setServerError("");
  }, [mode]);

  function edit(name: FieldName, value: string, set: (v: string) => void) {
    set(value);
    setErrors((old) => ({ ...old, [name]: undefined }));
    setServerError("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim();
    const found = checkFields(mode, cleanEmail, displayName, password);
    setErrors(found);
    setServerError("");
    const firstBad = (["email", "displayName", "password"] as const).find((name) => found[name]);
    if (firstBad) {
      refs[firstBad].current?.focus();
      return;
    }

    setBusy(true);
    try {
      if (!isLogin) await api.register(cleanEmail, displayName.trim(), password);
      await api.login(cleanEmail, password);
      location.hash = "#bets";
    } catch (err) {
      setServerError(serverErrorOf(err));
      setBusy(false);
    }
  }

  const toggle = (
    <button type="button" className="reveal" onClick={() => setShowPassword((s) => !s)}
      aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  );

  return (
    <main className="signin">
      <section className="signin-brand" aria-labelledby="signin-tagline">
        <div className="wordmark-big">
          <BigLogo />
          <span>AmicaBet</span>
        </div>
        <h1 id="signin-tagline" className="signin-tagline">Bet with friends. Settle by vote.</h1>
        <p className="signin-about">
          Friends bet tokens with each other and settle by vote. Tokens are points between friends, with no money value.
        </p>
        <ExampleBet />
      </section>

      <section className="card signin-card" aria-labelledby="signin-title">
        <h2 id="signin-title" className="signin-title">{isLogin ? "Log in" : "Create your account"}</h2>

        <form className="signin-form" onSubmit={submit} noValidate>
          <Field id="email" label="Email" type="email" inputMode="email" autoComplete="email"
            autoCapitalize="none" spellCheck={false} value={email} error={errors.email} inputRef={refs.email}
            onChange={(e) => edit("email", e.target.value, setEmail)} />

          {!isLogin && (
            <Field id="displayName" label="Name" autoComplete="nickname" value={displayName}
              hint={`What your friends see. Up to ${NAME_MAX} characters.`} error={errors.displayName}
              inputRef={refs.displayName} onChange={(e) => edit("displayName", e.target.value, setDisplayName)} />
          )}

          <Field id="password" label="Password" type={showPassword ? "text" : "password"}
            autoComplete={isLogin ? "current-password" : "new-password"} autoCapitalize="none" spellCheck={false}
            hint={isLogin ? undefined : `${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`} error={errors.password}
            inputRef={refs.password} trailing={toggle} value={password}
            onChange={(e) => edit("password", e.target.value, setPassword)} />

          <div className="server-error" role="alert">
            {serverError === "unauthorized" && "Wrong email or password."}
            {serverError === "emailTaken" && (
              <>An account with this email already exists. <a className="inline-link" href="#login">Log in instead</a></>
            )}
            {serverError === "unreachable" && "Couldn't reach AmicaBet. Try again."}
          </div>

          <button type="submit" className="btn primary signin-submit" aria-busy={busy} disabled={busy}>
            <span className={busy ? "label hidden" : "label"}>{isLogin ? "Log in" : "Create account"}</span>
            {busy && <span className="spinner" role="status" aria-label={isLogin ? "Logging in" : "Creating account"} />}
          </button>
        </form>

        <p className="signin-switch">
          {isLogin ? "New to AmicaBet?" : "Already have an account?"}{" "}
          <a className="inline-link" href={isLogin ? "#register" : "#login"}>{isLogin ? "Create an account" : "Log in"}</a>
        </p>
      </section>
    </main>
  );
}
