"use client";

import { useState, type ReactNode } from "react";
import { EFFECT_LABELS } from "@/lib/catalog/effects";
import type { EffectProfile } from "@/lib/catalog/rarity";
import { CardHolo } from "./card-holo";

/**
 * The large card on the card page. Cards printed both plain and as a reverse holo get a
 * switch between the two finishes (the scan shows the standard print).
 */
export function CardFinishViewer({
  profile,
  setId,
  reverseAvailable,
  children,
}: {
  profile: EffectProfile;
  setId: string;
  reverseAvailable: boolean;
  children: ReactNode;
}) {
  const [finish, setFinish] = useState<"standard" | "reverse">("standard");
  const shown = finish === "reverse" ? "reverse-holo" : profile;

  return (
    <div>
      <CardHolo profile={shown} setId={setId}>
        {children}
      </CardHolo>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 text-xs text-text-subtle">
        {reverseAvailable ? (
          <div
            role="group"
            aria-label="Finish"
            className="inline-flex rounded-full border border-border p-0.5"
          >
            {(["standard", "reverse"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={finish === value}
                onClick={() => setFinish(value)}
                className="rounded-full px-3 py-1 text-text-muted transition-colors hover:text-text aria-pressed:bg-surface-sunken aria-pressed:text-text"
              >
                {value === "standard" ? EFFECT_LABELS[profile] : EFFECT_LABELS["reverse-holo"]}
              </button>
            ))}
          </div>
        ) : (
          profile !== "none" && <span>{EFFECT_LABELS[profile]}</span>
        )}
        {shown !== "none" && (
          <span className="hidden [@media(hover:hover)]:inline">Move the pointer over the card</span>
        )}
        {shown !== "none" && <span className="[@media(hover:hover)]:hidden">Drag across the card</span>}
      </div>
    </div>
  );
}
