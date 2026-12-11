# Waterhoogte Waddenzee

Mobielvriendelijke viewer voor de waterhoogte op 16 locaties langs de Waddenzee en Scheveningen:
meting, verwachting van Rijkswaterstaat en astronomisch getij, met een tijdschuif die op iOS én Android werkt.

## Hoe het werkt

| Bestand | Wat |
|---|---|
| `index.html` | Eenvoudige weergave (hoofdpagina): grote waarde, één lijn, tijdschuif, alle locaties. Haalt data op via `api/data`. |
| `chart.html` | Grafiekweergave zoals de RWsOS-viewer, bereikbaar op `/chart`. Instellingen via de link: `/chart?loc=terschelling-west&theme=light` (standaard 1 dag terug, 2 vooruit). |
| `api/data.js` | Vercel serverless functie. Haalt meting en getij live op bij de openbare [Rijkswaterstaat Waterwebservices](https://rijkswaterstaatdata.nl/waterdata/), en de verwachting ("rws eindverwachting", ruim 9 dagen vooruit) uit RWsOS, dezelfde reeks als de RWsOS-viewer. Ligt RWsOS plat, dan de 48-uurs verwachting van de Waterwebservices. Vercel bewaart het antwoord 10 minuten in de cache. |
| `manifest.webmanifest`, `icons/` | Maakt de site installeerbaar als app (Android: "App installeren", iOS: "Zet op beginscherm"). |
| `sw.js` | Service worker: nodig voor installatie en toont offline de laatst opgehaalde gegevens. |
| `xmas.js` | Tijdelijk kerstthema op de hoofdpagina (slinger, groet, sneeuw). Staat vanzelf aan van 1 december t/m 6 januari. Test met `?xmas=1`, uit met `?xmas=0`. Weghalen: bestand en de script-regel in `index.html` verwijderen. |
| `vercel.json` | `cleanUrls` (zodat `/chart` werkt) en maximaal 60 seconden voor de functie. |

De Waterwebservices staan geen directe aanvragen vanuit de browser toe (geen CORS), daarom loopt het via de functie.
Per locatie staat in `LOCATIONS` ook de RWsOS-code (bijv. `WTER`) voor de verwachting.
De pagina ververst zichzelf elke 10 minuten zolang hij openstaat.

## Links per locatie

- Eenvoudige weergave: `/#delfzijl` (code met punten vervangen door streepjes)
- Grafiekweergave: `/chart?loc=delfzijl` met optioneel:
  - `pd=-1;2`: dagen terug;vooruit (terug 0 t/m 2, vooruit 1 t/m 10; standaard `-1;2`)
  - `ri=10`: verversingsinterval in minuten (5, 10, 15, 30 of 60; standaard 10)
  - `theme=light` of `dark`

  Deze drie zijn ook onderaan de grafiekpagina met plus/min-knoppen in te stellen. De keuze wordt op het
  toestel onthouden en in de link gezet, zodat je hem kunt delen. Meer dan 2 dagen terug of 10 vooruit kan pas als
  `DAYS_BACK`/`DAYS_AHEAD` in `api/data.js` omhoog gaan.

## Locaties

De lijst staat bovenaan `api/data.js` (`LOCATIONS`). Een locatie toevoegen: zoek de code op in de
catalogus van de Waterwebservices en voeg een regel `['Naam', 'code']` toe.

Bijzonderheden:
- **Holwerd**: meting van `holwerd.vaargeul`, getij van `holwerd.veersteiger`, verwachting uit RWsOS (`HOLW`).
- **Eemshaven**: de Waterwebservices leveren hier nu geen meting; wel getij en (via RWsOS, `EMSH`) de verwachting.

## App-icoon aanpassen

De iconen in `icons/` zijn gegenereerd (blauwe achtergrond, witte getijdengolf). Vervang ze door eigen PNG's
met dezelfde namen en afmetingen (192, 512, maskable 512, apple-touch 180, favicon 32). Verhoog daarna
`CACHE` in `sw.js` (bijv. `waterhoogte-v2`) zodat telefoons de nieuwe versie ophalen.

## Lokaal testen

```bash
npx vercel dev
```

Bron: Rijkswaterstaat. Meting en verwachting zijn ruwe, niet-gevalideerde gegevens.
