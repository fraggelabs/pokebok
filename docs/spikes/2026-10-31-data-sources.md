# Spike: datakällor och bilder för japanska kort (2026-10-31)

Fas 3 börjar med en kontroll av att den valda datakällan håller, innan vi bygger import och sidor.
Allt nedan är **uppmätt**, inte hämtat från dokumentation, om inte annat anges.

## Sammanfattning

- **TCGdex har bilder för bara 29 % av de japanska korten** (3 882 av 13 214), och enbart från två eror: Sword & Shield (53 %) och Scarlet & Violet (78 %). Alla andra eror har 0 bilder, även den nyaste MEGA-serien (2025–2026).
- **Bildkvaliteten är bra men inte toppklass.** Bilderna är rena digitala original, inte inskannade kort: japansk text, rätt proportioner, korrekta färger och ingen beskärning. Upplösningen är 600×825 px, vilket räcker i galleriet men blir något mjukt i en stor detaljvy på skärmar med hög upplösning.
- **Metadatan har luckor.**
  - Illustratör saknas för nästan alla kort från 2000–2007.
  - Rarity saknas för 20–50 % av korten i moderna set.
  - 82 av 204 set saknar kortlista helt, bland annat ADV, LEGEND och XY BREAK, och DP-eran (2006–2009) finns inte alls.
- **Engelska Pokémon-namn är löst.** PokeAPI har engelska och japanska namn för alla 1 025 arter, och TCGdex anger Pokédex-nummer för 85–100 % av Pokémon-korten.

## Täckning per era (TCGdex, alla 204 japanska set)

| Era (TCGdex-serie) | År        | Set |   Kort i listan |  Med bild |   Andel |
| ------------------ | --------- | --: | --------------: | --------: | ------: |
| PMCG (original)    | 1996–1999 |   6 |             457 |         0 |      0% |
| neo                | 2000–2001 |   4 |             323 |         0 |      0% |
| VS / web           | 2001      |   2 |             190 |         0 |      0% |
| e-Card             | 2001–2002 |   5 |             492 |         0 |      0% |
| ADV                | 2003–2004 |   5 |      0 (saknas) |         0 |         |
| PCG                | 2004–2007 |  10 |             722 |         0 |      0% |
| DP                 | 2006–2009 |   — |      finns inte |           |         |
| LEGEND             | 2009–2010 |   5 |      0 (saknas) |         0 |         |
| BW                 | 2010–2013 |  17 | 116 (av ~1 500) |         0 |      0% |
| XY / XY BREAK      | 2013–2016 |  21 |  61 (av ~1 800) |         0 |      0% |
| Sun & Moon         | 2016–2019 |  42 |           3 139 |         0 |      0% |
| Sword & Shield     | 2019–2024 |  45 |           1 887 |     1 007 |     53% |
| Scarlet & Violet   | 2022–2025 |  30 |           3 678 |     2 875 |     78% |
| MEGA               | 2025–2026 |  12 |           2 149 |         0 |      0% |
| **Totalt**         |           | 204 |      **13 214** | **3 882** | **29%** |

## Metadata per era (stickprov: 40 kort per serie, 480 kort)

| Era              | Illustratör |  Rarity | Pokédex-nr | Kategori |
| ---------------- | ----------: | ------: | ---------: | -------: |
| PMCG             |        100% |    100% |       100% |     100% |
| neo–PCG          |      **0%** |    100% |       100% |     100% |
| BW / XY          |        100% |    100% |       100% |     100% |
| Sun & Moon       |         93% |     83% |       100% |     100% |
| Sword & Shield   |        100% |     80% |       100% |     100% |
| Scarlet & Violet |        100% |     73% |        85% |     100% |
| MEGA             |         98% | **48%** |       100% |     100% |

Rarity anges på engelska ("Double rare", "Illustration rare", "Special illustration rare", "Character Super Rare" …).
Det passar bra till effektprofilerna för holo.

## Bildkvalitet

Stickprov från S1W, S12a (UR, guld), SV2a (SAR), SV8a och SV9:

- `high.png` = 600×825 px, 320–450 KB. `high.webp` = 56–205 KB. `low.webp` = 15–33 KB, 245×337 px.
- Visuellt granskade: SV2a 201 (Charizard ex SAR) och S12a 262 (Arceus VSTAR UR). Texten är skarp och färgerna är korrekta. Holo- och guldytor är "inbakade" som en platt textur, vilket fungerar bra under våra egna holo-lager.
- **Webp är 3–5 gånger mindre än png** och duger i galleriet. I detaljvyn använder vi `high.png`.

## Alternativ källa: pokemontcgapi.com (enligt dokumentation, ej testad)

- Listar **380 japanska set** från 1996-10-20 till 2026-09-16, med bilder "för varje tryckning". Täckning per era och upplösning anges inte och kräver en provnyckel för att mätas.
- **Villkor:** visning i den egna appen är tillåten, men _"systematically downloading or mirroring the images is not permitted"_. Bildlänkarna är signerade och gäller i ungefär en vecka, så vi skulle behöva förnya länkarna via deras API regelbundet. Det är ett löpande beroende av en extern tjänst.
- **Pris:** gratis prov (800 krediter, en gång, 30 dagar). Därefter från 29 €/mån (Developer, 50 000 krediter).
- **Att kontot skapas måste du göra själv.** Jag får inte skapa konton åt dig.

## Andra källor som avfärdats

- **pokemon-card.com** (officiell): komplett, men policyn förbjuder återpublicering.
- **pokemontcg.io / Scrydex:** fokus på internationella kort. Scrydex kostar från 29 USD/mån och är prisfokuserat.
- **Wikis och communityarkiv:** bilderna är upphovsrättsskyddade och saknar licens för återanvändning.

## Rekommendation

1. **Bygg importen källoberoende och börja med TCGdex.** All metadata importeras för alla 204 set, med bilder där de finns. Saknade fält (illustratör, rarity) lagras som okända, aldrig gissade.
2. **Gör upptäcktsdelarna bildfokuserade:** startsida, teman, rekommendationer och galleriets standardvy visar bara kort med japansk bild. Set utan bilder listas i ett eget avsnitt ("Images coming soon"), och enskilda kort visar en tydlig platshållare.
3. **Utvärdera pokemontcgapi.com parallellt:** du skapar en provnyckel och jag mäter täckning och upplösning för äldre eror och MEGA. Sedan beslutar vi om 29 €/mån är värt det.
4. **Komplettera metadatan själva över tid.** Illustratörer för 2000–2007 och rarity läggs i en egen override-tabell, som skrivs över ovanpå den importerade datan.

Mätskripten finns i sessionens tillfälliga mapp och skrivs om som riktiga importskript i `scripts/`.
