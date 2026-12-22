"use client";

import StaticBlock from "@/components/StaticBlock";
import { useIndexView } from "@/lib/reading-return";

export default function ConceptBody({ src, rev }: { src: string; rev: string | undefined }) {
  const { region } = useIndexView(null);
  return (
    <div {...region} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <StaticBlock src={src} rev={rev} id="body" />
    </div>
  );
}
