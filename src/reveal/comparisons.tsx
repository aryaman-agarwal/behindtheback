"use client";

import { useId, useState } from "react";
import type { FamiliarComparison } from "@/scan/types";
import { formatCount } from "@/scan/format";

const icons: Record<FamiliarComparison["nutrient"], string> = { sugars: "🥄", salt: "🧂", fat: "🫗", energy: "🍌" };
const labels: Record<FamiliarComparison["nutrient"], string> = { sugars: "Sugar", salt: "Salt", fat: "Fat", energy: "Energy" };

/** Familiar Comparisons with a whole pack / per serving switch (whole pack by default). */
export function Comparisons({
  wholePack,
  perServing,
  estimated,
  packGrams,
  servingGrams,
}: {
  wholePack: FamiliarComparison[] | null;
  perServing: FamiliarComparison[] | null;
  estimated: boolean;
  packGrams?: number;
  servingGrams?: number;
}) {
  const name = useId();
  const [basis, setBasis] = useState<"pack" | "serving">(wholePack ? "pack" : "serving");
  const items = basis === "pack" ? wholePack : perServing;
  if (!wholePack && !perServing) return <p className="muted">We need the pack size to put these in everyday terms.</p>;

  return (
    <div className="comparisons">
      <fieldset className="segmented">
        <legend className="visually-hidden">Amount</legend>
        {wholePack && (
          <label>
            <input type="radio" name={name} checked={basis === "pack"} onChange={() => setBasis("pack")} />
            Whole pack{packGrams ? ` (${Math.round(packGrams)}g)` : ""}
          </label>
        )}
        {perServing && (
          <label>
            <input type="radio" name={name} checked={basis === "serving"} onChange={() => setBasis("serving")} />
            Per serving{servingGrams ? ` (${Math.round(servingGrams)}g)` : ""}
          </label>
        )}
      </fieldset>
      <ul className="comparison-grid">
        {items?.map((c) => (
          <li key={c.nutrient}>
            <span className="comparison-icon" aria-hidden="true">
              {icons[c.nutrient]}
            </span>
            <span className="comparison-count">{formatCount(c.count)}</span>
            <span className="comparison-thing">{c.thing}</span>
            <span className="comparison-amount">
              {labels[c.nutrient]}: {c.unit === "kcal" ? `${c.amount} kcal` : `${formatCount(c.amount)}g`}
            </span>
          </li>
        ))}
      </ul>
      {estimated && <p className="muted small">No nutrition panel was photographed, so these are estimated from the ingredients.</p>}
    </div>
  );
}
