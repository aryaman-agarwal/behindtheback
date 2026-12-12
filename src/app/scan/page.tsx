import type { Metadata } from "next";
import Link from "next/link";
import { ScanFlow } from "./scan-flow";

export const metadata: Metadata = {
  title: "Scan a label · Behind the Back",
  description: "Photograph a food label to see what it's really made of.",
};

export default function ScanPage() {
  return (
    <main className="reveal-page scan-page">
      <Link href="/" className="brand">
        Behind the Back
      </Link>
      <ScanFlow />
    </main>
  );
}
