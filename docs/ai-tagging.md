# AI-assisted artwork tagging: evaluation (2026-10-31)

## Why

Themes ("Rainy Days"), tag pages and recommendations depend on knowing what each illustration shows.
No card database provides this: TCGdex has no artwork metadata, and the community sites we checked have
none we may reuse. We need our own tags, and tagging thousands of cards by hand is not realistic.

## What exists now

- **Data model:** `tags`, plus `card_tags` with `source` (`manual`/`ai`), `status` (`approved`/`pending`/`rejected`) and
  `confidence`. Only `approved` tags are public and only they feed themes, search and recommendations. Rejected
  tags are kept, so the same suggestion is never re-imported.
- **Review:** `/admin/review` lists pending suggestions per card, with approve, reject and bulk approve.
  `/admin/cards/[id]` edits one card's tags.
- **Pipeline:** `npm run tags:sheets` builds numbered contact sheets (12 cards per image), and
  `npm run tags:import -- --file=… --source=ai` loads a TSV (`card_id`, `tag`, `high|medium`). High-confidence
  suggestions are approved; medium ones wait for review.

## English pilot (2026-10-31, after the switch to English cards)

- **Scope:** the 154 Illustration Rare and Special Illustration Rare cards of 30th Celebration, the Mega Evolution
  sets 2–5 (Phantasmal Flames, Perfect Order, Chaos Rising, Pitch Black), Surging Sparks and 151
  (`npm run tags:sheets -- --sets=…`, 13 contact sheets).
- **Result:** 131 cards tagged, 211 card-tag pairs, in `data/tags/ai-pilot-2026-10-31-en.tsv`. All were imported
  with `--review`, so every suggestion waits at `/admin/review` until the owner approves it; themes, tag pages
  and tag search show nothing until then.
- **Next batches:** the other Scarlet & Violet and Mega Evolution sets (about 450 more IR/SAR cards), same flow.

## Japanese pilot (superseded)

The Japanese catalog was removed (decision 012); its tags were deleted with it. For the record:

- **Scope:** all 183 cards with Japanese images and an illustration rarity (IR, SAR, CHR, CSR).
- **Method:** Claude, in the development session, looked at the 16 contact sheets and tagged what each illustration
  clearly depicts. Cards with no clear scene (abstract art, action poses) were left untagged.
- **Result:** 121 of the 183 cards are tagged (166 card-tag pairs). 145 are approved (high confidence) and 21 are
  pending (medium). Result file: `data/tags/ai-pilot-2026-10-31.tsv`.
- **Themes with enough cards (at least 5) for the weekly rotation:** Cozy (13 approved), Ocean Life (11), In Bloom (10),
  Under the Stars (9) and Winter Wonderland (5). Rainy Days has only 1 so far, because rain is rare on illustration
  rares.
- **Accuracy:** not yet measured against an independent reviewer. Measure it by having a person check the 21 pending
  tags plus a random sample of about 30 approved ones, and record precision.
  - Known weak spots: "cozy" is subjective; "forest" vs "flowers" and "night" vs "dark art style" are borderline.
    Medium confidence was used for exactly these cases.

## Scaling options

The remaining ~3,700 cards with images are mostly Common/Uncommon/Rare. Since Scarlet & Violet, these often have
full scenic backgrounds, which is good for themes such as rain or beach.

| Option                                           | Cost                                                    | Effort                                         | Notes                                                   |
| ------------------------------------------------ | ------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------- |
| **A. Claude in a dev session** (as in the pilot) | No extra cost beyond the existing subscription          | About 330 contact sheets; a few sessions       | Same review flow. Slow but free.                        |
| **B. Claude API, Haiku 5.5, Batch API**          | **≈ $0.25 for all 3,882 cards with images** (see below) | One script, run once and then for new releases | Needs an Anthropic API key and a small prepaid balance. |
| **C. Claude API, Sonnet 5.5, Batch API**         | ≈ $5 for all cards with images                          | Same as B                                      | Better at subjective tags (cozy); probably unnecessary. |
| D. Manual only                                   | $0                                                      | Many hours                                     | Best precision; does not scale.                         |

### Cost estimate (Claude API pricing as of 2026-10; verify before running)

- **Image tokens** ≈ width × height / 750: about 110 for the 245×337 thumbnail and about 660 for 600×825. The
  thumbnail is enough to read a scene.
- **Per card:** about 110 image tokens, plus about 250 prompt tokens (the tag list and instructions, cacheable), plus
  about 60 output tokens (JSON, low effort).
- **Haiku 5.5** ($0.10 per million input tokens, $0.50 per million output tokens, Batch API -50%):
  - 3,882 cards × 360 input tokens ≈ 1.4 million tokens, or $0.14.
  - 3,882 × 60 output tokens ≈ 0.23 million tokens, or $0.12.
  - Total about $0.26, or **about $0.13 with the Batch API**. Thinking tokens are billed as output, so set effort to
    `low`. Even with 5× the output, the total stays under $1.
- **New releases** (about 100–200 cards per set): fractions of a cent per set.

## Risks and safeguards

- **Wrong tags in recommendations:** AI tags only reach the site through `approved`. Only high-confidence tags are
  auto-approved, and every tag can be rejected from the admin pages, which hides it immediately.
- **Copyright:** the illustrations are © The Pokémon Company and others. Classifying them sends the image to the
  model provider, but nothing is republished; the site still links the TCGdex image. Anthropic's commercial API terms
  say API data is not used for training by default. Check the current terms before running at scale.
- **API limits:** the Batch API processes jobs asynchronously (usually within hours) and avoids rate limits for a
  one-off run.
- **Cost control:** use a prepaid balance with auto-reload off, so a mistake cannot cost more than the balance.

## Recommendation

Start with **option A** for the next batches (free, same flow as the pilot), focusing on Scarlet & Violet commons, which
have the most scenic art. If the catalog grows faster than that is practical, option B costs well under one dollar
for everything and remains an owner decision, since it needs an API key.
