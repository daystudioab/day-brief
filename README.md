# DAY Brief

Ett projektformulär med AI-hjälp för WordPress och Elementor. Besökaren skriver fritt vad hen behöver och trycker på **Shape my brief**. AI:n gör ett första utkast till brief: projekttyp, mål, omfattning, tidsram, budgetintervall och ett par frågor att fundera på. Allt går att redigera innan det skickas. Det är ingen chatt: AI:n svarar en gång per tryck.

Byggt för studioday.se. Formuläret ärver sidans typsnitt och följer sajtens storlekar (37, 29 och 21 px).

## Installation

1. Ladda ner zip-filen (eller klona repot) och installera den under **Tillägg → Lägg till nytt → Ladda upp tillägg**.
2. Aktivera **DAY Brief**.
3. Gå till **DAY Brief → Inställningar** i adminmenyn och fyll i API-nyckel och mottagaradress.
4. Lägg in formuläret med Elementor-widgeten **DAY Brief** eller kortkoden `[day_brief]`.

## API-nyckel

AI-hjälpen använder Anthropics API. Skapa en nyckel i Anthropic Console och lägg in den på ett av två sätt:

- **Säkrast:** i `wp-config.php`: `define( 'DAY_BRIEF_API_KEY', 'sk-ant-…' );`
- **Enklast:** i fältet under **DAY Brief → Inställningar**. Fältet visar aldrig en sparad nyckel.

Utan nyckel fungerar formuläret som ett vanligt formulär, och AI-knappen visas inte.

## Tjänster och budget

Under inställningarna står en tjänst per rad:

```
Namn | vad den omfattar | budgetintervall
```

Budgeten är valfri. Exempel: `Website | Design and build of a company website | €8,000–20,000`.

- AI:n får bara välja bland de intervall som står här. Den hittar aldrig på egna belopp, och servern kastar allt som inte matchar listan.
- Står inget intervall på någon rad visas inget budgetfält i formuläret.
- Tjänsternas namn blir de klickbara valen under **Project**.

## Vad som skickas vart

- **Till AI:n:** bara texten i den stora rutan. Aldrig namn, e-post eller IP-adress.
- **Till dig:** ett mejl med besökarens egna ord och den redigerade briefen, med besökaren som svarsadress. Samma text sparas som en privat post under **DAY Brief → Förfrågningar**.

## Skydd mot missbruk

- Texten får vara högst 1 500 tecken.
- Gräns per besökare och timme (standard 6 utkast) och totalt per dygn (standard 150). Dygnsgränsen sätter ett tak för kostnaden.
- Ett dolt fält och en tidsstämpel stoppar enkla robotar.
- Texten från besökaren behandlas som data. Instruktioner i den följs inte.
- Svarar inte AI-tjänsten kan besökaren ändå skicka sina anteckningar. Senaste felet från API:t visas på inställningssidan.

## Texter och stil

Alla texter som besökaren ser går att ändra i Elementor-widgeten under **Texter**. Under **Stil** finns typsnitt, färger och maxbredd.

## Filer

```
day-brief.php                     Pluginets huvudfil
includes/class-dbr-options.php    Inställningar och standardvärden
includes/class-dbr-form.php       Formulärets HTML
includes/class-dbr-api.php        REST: token, shape (AI) och send
includes/class-dbr-settings.php   Inställningssidan
includes/class-dbr-widget.php     Elementor-widgeten
assets/js/day-brief.js            Formulärets logik (inga beroenden)
assets/css/day-brief.css
demo/index.html                   Fristående demo med ett fast AI-svar
```

Demon kör du lokalt med till exempel `python3 -m http.server` i repots rot. Öppna sedan `http://localhost:8000/demo/`.

---

DAY Studio AB · [studioday.se](https://studioday.se)

## Versioner

- **0.1.0** – Första versionen.
