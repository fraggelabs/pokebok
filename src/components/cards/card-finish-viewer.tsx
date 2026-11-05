"use client";

import { useState, type ReactNode } from "react";
import { EFFECT_LABELS } from "@/lib/catalog/effects";
import type { EffectProfile } from "@/lib/catalog/rarity";
import { segmentOption, segmentTrack } from "@/components/ui/button";
import { CardHolo } from "./card-holo";

/**
 * The large card on the card page. Cards printed both plain and as a reverse holo get a
 * switch between the two finishes (the scan shows the standard print).
 */
export function CardFinishViewer({
  profile,
  setId,
  stage,
  rarityCode,
  category,
  cardId,
  reverseAvailable,
  children,
}: {
  profile: EffectProfile;
  setId: string;
  stage: string | null;
  rarityCode: string | null;
  category: string;
  cardId: string;
  reverseAvailable: boolean;
  children: ReactNode;
}) {
  const [finish, setFinish] = useState<"standard" | "reverse">("standard");
  const shown = finish === "reverse" ? "reverse-holo" : profile;

  return (
    <div>
      <CardHolo
        profile={shown}
        setId={setId}
        stage={stage}
        rarityCode={rarityCode}
        category={category}
        cardId={cardId}
      >
        {children}
      </CardHolo>
      <div className="mt-5 flex flex-col items-center gap-3 text-xs text-text-subtle">
        {reverseAvailable ? (
          <div role="group" aria-label="Finish" className={`${segmentTrack} w-fit`}>
            {(["standard", "reverse"] as const).map((value) => {
              const label = value === "standard" ? EFFECT_LABELS[profile] : EFFECT_LABELS["reverse-holo"];
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={finish === value}
                  onClick={() => setFinish(value)}
                  className={segmentOption}
                >
                  {/* A hidden copy in the chosen weight keeps the width, as the chosen label is bolder. */}
                  <span className="grid justify-items-center">
                    <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-medium">
                      {label}
                    </span>
                    <span className="col-start-1 row-start-1">{label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          profile !== "none" && <span>{EFFECT_LABELS[profile]}</span>
        )}
        {/* Its space is kept while the plain finish shows, so switching finish moves nothing. */}
        {(profile !== "none" || reverseAvailable) && (
          <span className={shown === "none" ? "invisible" : undefined}>
            <span className="hidden [@media(hover:hover)]:inline">Move the pointer over the card</span>
            <span className="[@media(hover:hover)]:hidden">Drag across the card</span>
          </span>
        )}
      </div>
    </div>
  );
}
