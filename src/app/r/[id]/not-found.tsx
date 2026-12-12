import Link from "next/link";

export default function RevealNotFound() {
  return (
    <main className="reveal-page">
      <h1 className="headline">Nothing here.</h1>
      <p className="summary">This Reveal doesn&apos;t exist, or the link is incomplete.</p>
      <div className="actions">
        <Link href="/" className="button button-primary">
          See what&apos;s in popular products
        </Link>
      </div>
    </main>
  );
}
