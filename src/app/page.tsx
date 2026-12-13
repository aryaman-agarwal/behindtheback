import Link from "next/link";
import { showcaseIds, showcaseReveal } from "@/showcase";
import { formatShare } from "@/scan/format";

export default async function Home() {
  const reveals = (await Promise.all(showcaseIds.map(showcaseReveal))).filter((r) => r !== null);
  return (
    <main className="home">
      <header className="reveal-header">
        <p className="brand">Behind the Back</p>
        <h1 className="headline">It&apos;s only…</h1>
        <p className="summary">What packaged food is really made of, by estimated share of weight.</p>
      </header>
      <Link href="/scan" className="button button-primary home-cta">
        Scan a label
      </Link>
      <ul className="home-grid">
        {reveals.map((r) => {
          const top = r.breakdown.layers[0];
          return (
            <li key={r.id}>
              <Link href={`/r/${r.id}`} className="home-card">
                <span className="home-card-kind">{r.product.kind}</span>
                <span className="home-card-top">
                  {formatShare(top.percent, top.precision)} {top.label.toLowerCase()}
                </span>
                <span className="home-card-name">{r.product.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
