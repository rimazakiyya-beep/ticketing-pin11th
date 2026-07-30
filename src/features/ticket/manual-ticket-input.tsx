"use client";

import { FormEvent, useState } from "react";
import { Keyboard, LoaderCircle } from "lucide-react";

export function ManualTicketInput({ onSubmit }: { onSubmit: (token: string) => Promise<void> }) {
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = token.trim();
    if (!value) return;
    setPending(true);
    try {
      await onSubmit(value);
      setToken("");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="manual-scan" onSubmit={submit}>
      <div className="field"><label htmlFor="ticket-token">Input kode QR manual</label><input id="ticket-token" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Tempel isi kode QR" autoComplete="off" /></div>
      <button className="button button-light" disabled={pending || !token.trim()}>{pending ? <LoaderCircle size={18} /> : <Keyboard size={18} />} Validasi kode</button>
    </form>
  );
}
