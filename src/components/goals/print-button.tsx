"use client";
import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} aria-label={label} title={label}
      className="grid size-10 place-items-center rounded-full border border-band-line transition-colors duration-200 hover:border-accent hover:text-accent">
      <Printer className="size-4" />
    </button>
  );
}
