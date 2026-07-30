import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="shell navbar">
      <Link className="brand" href="/">
        <span className="brand-mark">11</span>
        <span>PIN Universitas Lampung</span>
      </Link>
      <nav className="navlinks" aria-label="Navigasi utama">
        <Link href="/#tentang">Tentang</Link>
        <Link href="/status">Cek status</Link>
        <Link href="/panitia">Panitia</Link>
        <Link className="button button-primary" href="/daftar">Daftar seminar</Link>
      </nav>
    </header>
  );
}
