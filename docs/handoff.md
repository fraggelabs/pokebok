# Överlämning till nästa session (2026-11-02)

Läs den här filen först. Den sammanfattar läget efter den förra långa sessionen.

## Om projektet och samarbetet

- **PokeBok:** ett icke-kommersiellt galleri för Pokémonkort, live på www.pokebok.com.
- **Stack:** Next.js 16 med Cache Components, Supabase (projekt `kctazhuvgrnsmwtqopfd`, eu-west-2), Vercel och TCGdex som datakälla.
- **Repo:** `C:\Users\andre\Documents\claudecode-projekt\pokebok`, gren `main`.
- **Ägare:** Andreas, produktägare och inte utvecklare.
  - Svara på **svenska** och förklara enkelt.
  - Sajten och koden är på **engelska**.
- **Next.js:** läs `node_modules/next/dist/docs/` innan du skriver Next-kod. Versionen skiljer sig från träningsdatan (se `AGENTS.md`).
- **Kontroll innan commit:** `npm run check` (lint, typer, Prettier och tester) och `npm run build`.

## Regler som gäller

- **Pusha bara när Andreas säger till.** Fråga varje gång.
- **Hemliga nycklar:**
  - Klistra aldrig in nycklar i chatten och be aldrig om dem.
  - Skriv aldrig ut värden från `.env.local`.
  - Committa aldrig `.env.local`.
- **Konton och lösenord:** skapa inga konton och fyll aldrig i lösenord åt ägaren.
- **Databasen:**
  - Migreringar och ändringar i produktionsdata stoppas av spärren i automatiskt läge.
  - Be Andreas godkänna. Försök inte komma runt spärren.
- **Integritet:** samla inte in eller logga besöksdata i onödan. Inget får läcka om en leverantör blir hackad.
- **Var noggrann med visuellt arbete:**
  - Granska inzoomade kanter innan du säger att något är klart.
  - Andreas har flera gånger påpekat fel som jag missat.

## Gjort nyligen (allt pushat, senast 2a2bd18)

1. **Taggar för motiven i korten**
   - Alla 19 659 kort med bild är omtaggade med Claude Sonnet 5.5 via Batches API (`scripts/tagging/ai-tag.ts`, `npm run tags:ai`). Taggarna ersätter de från Haiku.
   - Opus testades men var inte tydligt bättre.
   - De tidigare godkända AI-taggarna och de som granskats för hand togs bort, och Sonnets taggar importerades (`import-tags.ts --replace`). TSV-filerna ligger i `data/tags/`.
   - Nya taggar granskas i `/admin/review`.
2. **Kortsidan:** "In the artwork" visas som taggar i huvudpanelen under illustratören. Detaljerna går över hela bredden.
3. **Exakta holomasker**
   - Klassisk holo och reverse holo täcker nu bara själva illustrationen. Porträttet av förstadiet uppe till vänster och banderollerna lämnas utan holo.
   - Maskerna genereras av `scripts/holo/art-masks.ts` (`npm run holo:masks`) till `public/holo-masks/`. Klienten läser dem via `src/lib/holo/masks.ts`.
   - Täckning: cirka 89 % av korten med klassisk holo och 97,7 % av korten med reverse holo.
   - Behåller tidsepokens ungefärliga fönster: LV.X, Prime, Legend, SP, ett 50-tal udda skanningar och Classic Collection.
4. **18 kort med fel holotyp** satt till holo över hela kortet via överstyrningar:
   - bw5 EX ×6;
   - sm3-39;
   - 30th-c ×7;
   - cel25cc CC022–CC025.
5. **Holotyp per kort** ändras på kortets adminsida (`/admin/cards/<id>`, avsnittet "Holo finish"). Sparar man där töms cachen för kortsidorna.

## Säkerhet och staging (2026-11-03)

- **Läs `docs/security.md` innan du rör auth, databasen, miljövariabler, CI eller testerna.**
- Staging: Supabase-projektet `pokebok-staging` (`cgccknslgivfghkdohuj`). Vercel Preview pekar dit; produktionens variabler gäller bara Production (P1).
- Alla tester som når en databas går genom spärren `tests/guard/staging-env.ts` och kan aldrig nå produktionen. Lokalt behövs `.env.staging.local`.
- Granskningen och fynden: `docs/security-audit-2026-11.md`. Ändringar i produktionen loggas i `docs/security.md`.

## Öppet och idéer

- Deployen av 2a2bd18 (holomaskerna) är klar i produktion, utan körfel det senaste dygnet. Holon är inte granskad visuellt på livesajten.
- **Vercel-tillägget är installerat** och kopplat till Vercel-kontot (team "fragge", projekt `prj_hPO0zCdLiRSAFWWsQ2tdQl9R6wX4`). Telemetrin är avstängd.
- Holo är inte testat på en riktig mobil.
- **Cachning är nästa intressanta område.**
