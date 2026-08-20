"use client";

import { FormEvent, useState } from "react";
import { Keyboard, LoaderCircle } from "lucide-react";

const MAX_CODE_LENGTH = 128;

export function ManualTicketInput({ onSubmit }: { onSubmit: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = code.trim();
    if (!value || value.length > MAX_CODE_LENGTH) return;
    setPending(true);
    try {
      await onSubmit(value);
      setCode("");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="manual-block" onSubmit={submit}>
      <div>
        <label htmlFor="kode-unik">Kode unik peserta</label>
        <p className="manual-hint">Gunakan bila barcode tidak terbaca kamera.</p>
      </div>
      <input
        id="kode-unik"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="Contoh: PIN11-A7K92X"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={MAX_CODE_LENGTH}
      />
      <button className="button button-pin" disabled={pending || !code.trim()}>
        {pending ? <LoaderCircle size={18} aria-hidden="true" /> : <Keyboard size={18} aria-hidden="true" />}
        {pending ? "Memvalidasi..." : "Validasi kode"}
      </button>
    </form>
  );
}
