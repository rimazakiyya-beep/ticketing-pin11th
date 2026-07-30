"use client";

import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { login } from "@/features/auth/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form action={action} className="form-grid">
      <div className="field field-full"><label htmlFor="email">Email panitia</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div className="field field-full"><label htmlFor="password">Kata sandi</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      {state.error && <div className="field-full alert alert-error">{state.error}</div>}
      <button className="button button-primary field-full" disabled={pending}><LogIn size={18} /> {pending ? "Memeriksa..." : "Masuk"}</button>
    </form>
  );
}
