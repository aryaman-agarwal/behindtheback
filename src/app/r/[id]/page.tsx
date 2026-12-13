import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getReveal } from "@/reveal/get-reveal";
import { showcaseIds } from "@/showcase";
import { ContainerVisual } from "@/reveal/container-visual";
import { RevealCarousel } from "@/reveal/reveal-carousel";
import { Comparisons } from "@/reveal/comparisons";
import { ShareCardActions } from "@/reveal/share-card-actions";
import { ShareButton } from "@/reveal/share-button";
import { formatShare, rangeSentence } from "@/scan/format";
import type { Confidence, Reveal } from "@/scan/types";

export async function generateStaticParams() {
  return showcaseIds.map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const reveal = await getReveal(id);
  if (!reveal) return { title: "Reveal not found" };
  const top = reveal.breakdown.layers.slice(0, 3).map((l) => `${formatShare(l.percent, l.precision)} ${l.label.toLowerCase()}`);
  return {
    title: `It's only ${reveal.product.kind}: ${reveal.product.name}`,
    description: `${top.join(", ")}. Estimated share by weight.`,
  };
}

export default function RevealPage({ params }: PageProps<"/r/[id]">) {
  return (
    <main className="reveal-page">
      <Suspense fallback={<RevealSkeleton />}>
        <RevealView params={params} />
      </Suspense>
    </main>
  );
}

async function RevealView({ params }: { params: PageProps<"/r/[id]">["params"] }) {
  const { id } = await params;
  const reveal = await getReveal(id);
  if (!reveal) notFound();
  const { product, breakdown } = reveal;

  return (
    <>
      <header className="reveal-header">
        <Link href="/" className="brand">
          Behind the Back
        </Link>
        <h1 className="headline">
          It&apos;s only {product.kind}.
        </h1>
        <p className="eyebrow">
          {product.name} · Estimated share by weight <ConfidenceBadge confidence={breakdown.confidence} />
        </p>
      </header>

      <RevealCarousel
        label={`What's in ${product.name}`}
        slides={[
          { name: "Container", content: <ContainerVisual id={reveal.id} layers={breakdown.layers} packaging={product.packaging} /> },
          { name: "Every ingredient", content: <IngredientBars reveal={reveal} /> },
          {
            name: "In everyday terms",
            content: (
              <Comparisons
                wholePack={reveal.comparisons.wholePack}
                perServing={reveal.comparisons.perServing}
                estimated={reveal.nutrients?.source === "estimated"}
                packGrams={product.netWeightGrams}
                servingGrams={product.servingGrams}
              />
            ),
          },
        ]}
      />

      <p className="summary">{reveal.summary.text}</p>

      <Twin twin={reveal.twin} />

      <details className="how">
        <summary>How we estimated this</summary>
        <div className="how-body">
          <p>
            Labels list ingredients by weight but rarely give percentages. We start from typical recipes, then adjust until
            the shares follow the label&apos;s order, match any percentages it declares, and add up to its nutrition figures.
          </p>
          {breakdown.notes.map((note) => (
            <p key={note} className="note">
              {note}
            </p>
          ))}
          <dl>
            {breakdown.ingredients.map((ing) => (
              <div key={ing.name}>
                <dt>
                  {ing.name} · {formatShare(ing.percent, ing.precision)} <ConfidenceBadge confidence={ing.confidence} />
                </dt>
                {ing.reasons.map((r) => (
                  <dd key={r}>{r}</dd>
                ))}
                {rangeSentence(ing.range, ing.declared) && <dd className="range">{rangeSentence(ing.range, ing.declared)}</dd>}
              </div>
            ))}
          </dl>
        </div>
      </details>

      <ShareCardActions id={reveal.id} title={`It's only ${product.kind}`} />
      <div className="actions">
        <ShareButton title={`It's only ${product.kind}`} text={reveal.summary.text} />
        <Link href="/scan" className="button">
          Scan your own label
        </Link>
        <Link href="/" className="button">
          See more products
        </Link>
      </div>
    </>
  );
}

function IngredientBars({ reveal }: { reveal: Reveal }) {
  const max = Math.max(...reveal.breakdown.ingredients.map((i) => i.percent));
  return (
    <ol className="bars">
      {reveal.breakdown.ingredients.map((ing) => (
        <li key={ing.name}>
          <span className="bar-name">
            {ing.name}
            {ing.declared && <span className="tag">on label</span>}
          </span>
          <span className="bar-track" aria-hidden="true">
            <span className="bar-fill" style={{ inlineSize: `${Math.max(0.8, (ing.percent / max) * 100)}%` }} />
          </span>
          <span className="bar-value">{formatShare(ing.percent, ing.precision)}</span>
        </li>
      ))}
    </ol>
  );
}

function Twin({ twin }: { twin: Reveal["twin"] }) {
  if (!twin) return null;
  return (
    <aside className="twin" aria-label="Real Food Twin">
      {twin.kind === "promised" ? (
        <>
          <p className="twin-kicker">The real food on the pack</p>
          <p className="twin-line">
            <strong>{twin.name}</strong>: {formatShare(twin.promisedPercent, twin.promisedPrecision)} of what&apos;s inside
          </p>
          <div className="twin-meter" role="img" aria-label={`${formatShare(twin.promisedPercent, twin.promisedPrecision)} ${twin.promisedIngredient}`}>
            <span style={{ inlineSize: `${Math.max(1, twin.promisedPercent)}%` }} />
          </div>
        </>
      ) : (
        <>
          <p className="twin-kicker">Compare with</p>
          <p className="twin-line">
            <strong>{twin.name}</strong>, made in a kitchen from the ingredients you&apos;d expect.
          </p>
        </>
      )}
    </aside>
  );
}

function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const text = { high: "High confidence", medium: "Medium confidence", low: "Rough estimate" }[confidence];
  return <span className={`badge badge-${confidence}`}>{text}</span>;
}

function RevealSkeleton() {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading Reveal">
      <div className="skeleton-line wide" />
      <div className="skeleton-jar" />
    </div>
  );
}
