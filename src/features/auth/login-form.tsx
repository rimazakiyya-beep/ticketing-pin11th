"use client";

import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { login } from "@/features/auth/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action} className="checkin-form">
      <div className="field">
        <label htmlFor="email">Email admin</label>
        <input id="email" name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} required />
      </div>
      <div className="field">
        <label htmlFor="password">Kata sandi</label>
        <input id="password" name="password" type="password" autoComplete="current-password" maxLength={256} required />
      </div>
      {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      <button className="button button-pin" disabled={pending}>
        <LogIn size={18} aria-hidden="true" /> {pending ? "Memeriksa..." : "Masuk"}
      </button>
    </form>
  );
}
