# DAY Brief

En ruta med en AI-agent för projektförfrågningar, för WordPress och Elementor. Besökaren beskriver sitt projekt i en tom ruta. Agenten ställer korta följdfrågor en i taget, föreslår funktioner som klickbara val, frågar om deadline och budget och bygger under tiden en brief. När briefen är klar lämnar besökaren namn och e-post, och du får brief och samtal i ett mejl.

- Fungerar på svenska och engelska. Agenten följer det språk besökaren skriver på, och rutans egna texter byter språk efter första svaret.
- Rutan har en AI-ikon och växlande platshållartexter som du själv bestämmer.
- Svaret skrivs direkt under frågan och alternativen ligger under det. När allt är skickat skrivs tacket och en sammanfattning ut direkt på sidan, tonar bort, och blocken under glider upp. Resten av sidan tonas ner medan rutan används. I mejlet kommer den uppdelad i fält.
- Svaren strömmas: frågan börjar synas medan resten av svaret räknas fram.
- Ett samtal är högst åtta frågor.

Byggt för studioday.se. Rutan ärver sidans typsnitt.

## Installation

1. Ladda ner zip-filen (eller klona repot) och installera den under **Tillägg → Lägg till nytt → Ladda upp tillägg**.
2. Aktivera **DAY Brief**.
3. Gå till **DAY Brief → Inställningar** i adminmenyn och fyll i API-nyckel och mottagaradress.
4. Lägg in formuläret med Elementor-widgeten **DAY Brief** eller kortkoden `[day_brief]`.

## Uppdateringar

Nya versioner hämtas från det här repot. WordPress visar dem i den vanliga uppdateringslistan, och i tilläggslistan finns länken **Sök efter uppdatering** vid DAY Brief, som kollar direkt.

- Repot måste gå att läsa utan inloggning (publikt), annars når sajten inte versionsfilen.
- Varje paket kontrolleras mot en kontrollsumma i `dist/update.json` innan det installeras.
- En ny version släpps med `python3 tools/release.py "Vad som är nytt"`, följt av commit och push till main.

## API-nyckel

AI-hjälpen använder Anthropics API. Skapa en nyckel i Anthropic Console och lägg in den på ett av två sätt:

- **Säkrast:** i `wp-config.php`: `define( 'DAY_BRIEF_API_KEY', 'sk-ant-…' );`
- **Enklast:** i fältet under **DAY Brief → Inställningar**. Fältet visar aldrig en sparad nyckel.

Utan nyckel fungerar rutan som ett vanligt formulär: besökaren skriver, lämnar namn och e-post och skickar.

## Tjänster och budget

Under inställningarna står en tjänst per rad:

```
Namn | vad den omfattar | budgetintervall | svenskt namn
```

Budget och svenskt namn är valfria. Exempel: `Website | Design and build of a company website | €8,000–20,000 | Webbplats`. Det svenska namnet visas i briefen när besökaren skriver på svenska. Standardtjänsterna har svenska namn även om fältet är tomt.

- Står det intervall här föreslår agenten dem som svarsalternativ när den frågar om budget. Annars frågar den öppet.
- Agenten nämner aldrig egna priser. Budgeten i briefen är antingen ett intervall från listan eller besökarens egna siffror. Servern kastar alla andra belopp.
- Tjänsternas namn är de projekttyper agenten kan välja mellan.

## Svarstid

Inställningssidan visar hur lång tid det senaste svaret tog: tiden till de första orden och till hela svaret. Modellen avgör mest. Strömningen kräver att servern inte buffrar svaret. Gör den det fungerar allt ändå, men frågan visas först när hela svaret är klart.

## Vad som skickas vart

- **Till AI:n:** bara samtalet, alltså det besökaren skriver i rutan och agentens frågor. Aldrig namn, e-post eller IP-adress.
- **Till dig:** ett mejl med briefen och hela samtalet, med besökaren som svarsadress. Samma text sparas som en privat post under **DAY Brief → Förfrågningar**.

## Skydd mot missbruk

- Första meddelandet får vara högst 1 500 tecken och varje svar högst 600. Ett samtal är högst åtta AI-svar.
- Gräns per besökare och timme (standard 40 AI-svar) och totalt per dygn (standard 600). Dygnsgränsen sätter ett tak för kostnaden.
- Ett dolt fält och en tidsstämpel stoppar enkla robotar.
- Texten från besökaren behandlas som data. Instruktioner i den följs inte.
- Svarar inte AI-tjänsten kan besökaren försöka igen eller skicka det som redan finns. Senaste felet från API:t visas på inställningssidan.

## Texter och stil

I Elementor-widgeten ställer du in de växlande platshållartexterna på engelska och svenska (en per rad) och vilket språk rutan visar före första svaret. Under **Stil** finns typsnitt, färger, rutans höjd och bakgrund samt maxbredd. Övriga texter finns på båda språken i `assets/js/day-brief.js`.

De växlande texterna visas varannan på engelska och varannan på svenska. Det går att stänga av i widgeten.

Kortkoden tar ett valfritt språk och kan stänga av växlingen: `[day_brief lang="sv" mix="0"]`.

## Filer

```
day-brief.php                     Pluginets huvudfil
includes/class-dbr-options.php    Inställningar och standardvärden
includes/class-dbr-form.php       Rutans HTML
includes/class-dbr-api.php        REST: token, turn (agenten) och send
includes/class-dbr-settings.php   Inställningssidan
includes/class-dbr-widget.php     Elementor-widgeten
includes/class-dbr-updater.php    Uppdateringar från GitHub
assets/js/day-brief.js            Samtalet och texterna (inga beroenden)
assets/css/day-brief.css
demo/index.html                   Fristående demo med ett fast manus
tools/release.py                  Bygger dist/day-brief-VERSION.zip och dist/update.json
```

Demon kör du lokalt med till exempel `python3 -m http.server` i repots rot. Öppna sedan `http://localhost:8000/demo/`.

---

DAY Studio AB · [studioday.se](https://studioday.se)

## Versioner

- **0.4.44** – Slutsvaret skrivs utan markör, och varje bokstav tonar in mjukt. Rutan tonar bort i stället för att svepas ut. Rutan är smalare (22 em, ändras med Maxbredd i widgeten). Pilen visas bara när det finns något att skicka eller när agenten arbetar, och viker undan när Fortsätt finns.
- **0.4.43** – Tjänstelistan är komplett, med Marknadsföring som ny rad (Google-annonser, annonser i sociala medier, nyhetsbrev, innehåll, SEO och texter). Rader du själv har ändrat rörs inte. Nytt fält: Det här gör vi inte. Den som tackar nej får ett tack, och rutan börjar om. Vid flera behov fördelas frågorna mellan dem. Frågor om vad som är först eller viktigast har ett enda svar.
- **0.4.42** – Vill besökaren prata med någon går rutan direkt till namn och telefonnummer. Den som redan gett tidsplan och budget får högst tre frågor. Agenten säger rakt ut vad studion inte gör, frågar inte om det som valts bort och svarar bättre på prisfrågor. Ett ord räcker som start. Hela rutan rullas mjukt in i bild. Ett nej går direkt vidare även vid flerval. Kan skriptet inte laddas försöker rutan en gång till och visar sedan mejladressen.
- **0.4.41** – Namnfältet säger bara Namn, på engelska Name.
- **0.4.40** – Agenten hoppar inte längre över steg: frågor om telefonnummer eller kontaktformulär på sajten stoppas inte, och tidsplan och budget frågas alltid innan samtalet avslutas. Vid flerval går inget vidare förrän man klickar på Fortsätt.
- **0.4.39** – Tacket och sammanfattningen är i samma mörka färg, står kvar i två sekunder och tonar bort. Blocken runt om glider på plats medan sidan ljusnar.
- **0.4.38** – Avslutningen: ytan sveper bort, tacket och sammanfattningen skrivs ut direkt på sidan och därefter tonas resten av sidan upp.
- **0.4.37** – Sammanfattningen visas först när allt är skickat, och rutan krymper då till en rad. Resten av sidan tonas ner medan rutan används; styrkan ställs in i widgeten.
- **0.4.36** – Frågorna räknar inte längre upp samma saker som alternativen under.
- **0.4.35** – Briefen är en mening under rutan som växer med varje svar. Svaret står direkt under frågan i full storlek, alternativen under det. Kortare frågor.
- **0.4.34** – Briefen står till höger om rutan när det finns plats. Agenten frågar inte om det besökaren redan har sagt, briefen upprepar sig inte, och fältet är mindre när det finns svarsalternativ.
- **0.4.33** – Rutan sveper in från vänster när den syns, sedan kommer pilen och texten. Kan stängas av i widgeten.
- **0.4.32** – Inga hopp: briefen får sin plats direkt, tomma rutor visas innan alternativen kommer, svarsfältet väntar in dem, och frågan ligger kvar tills nästa är klar.
- **0.4.31** – Motion design ersätter Art direction i standardlistan över tjänster.
- **0.4.30** – Animationerna är återställda till hur de var i 0.4.28.
- **0.4.29** – Animationerna är omgjorda: en takt och en kurva, alternativen kommer in på rad, ovalda alternativ tonar bort när svaret skickas, frågan byts mjukt och nya rader i briefen markeras kort.
- **0.4.28** – Texten i briefen är 1 px större.
- **0.4.27** – Alternativ som utesluter varandra (ja eller nej, "bara X") går inte längre att kombinera. "Vet inte än" är alltid ett eget svar. Ljusare fokusram på knapparna.
- **0.4.26** – Agenten får aldrig fråga efter namn, e-post eller telefon: rutan samlar in namn och e-post själv efter intervjun. Det skickade svaret står kvar i fältet medan agenten arbetar.
- **0.4.25** – De växlande texterna skrivs fram med skrivmaskinseffekt, med en blinkande markör efter sista bokstaven.
- **0.4.24** – AI-ikonen är borta. En blinkande textmarkör visar var man skriver, och den pulserar medan agenten arbetar.
- **0.4.23** – Den stora texten i rutan har samma storlek som sidans löptext: 37 px på dator, 29 px på surfplatta och 21 px på mobil.
- **0.4.22** – Den lilla texten har vikten 420.
- **0.4.21** – Den lilla texten (brief, svarsalternativ och smårader) har vikten 415.
- **0.4.20** – Rutans yta kan väljas i widgeten: tunn ram eller ingen ram med en svag mörkare ton, med reglage för tonens styrka.
- **0.4.19** – Agenten frågar aldrig om budget två gånger och upprepar aldrig en fråga. Efter budgetsvaret går samtalet vidare till namn och e-post.
- **0.4.18** – Rutan växer med innehållet i små steg och krymper aldrig. Ingen scroll inuti rutan.
- **0.4.17** – Svarsalternativen har samma tunna ram som rutan och raka hörn. Valda alternativ markeras med en bakgrundston.
- **0.4.16** – Svarsalternativen har raka hörn och ingen ram, bara en bakgrundston.
- **0.4.15** – Den växlande texten och pilen har samma grå som övrig dämpad text.
- **0.4.14** – Inloggade administratörer omfattas inte av gränsen per besökare och timme, så att det går att testa fritt.
- **0.4.12** – Rutan startar en rad hög och växer nedåt när besökaren börjar skriva (kan stängas av i widgeten med Starta låg). Texten under rutan är borta.
- **0.4.11** – På engelska frågar agenten efter budget i euro: "Roughly what budget do you have (in euros)?".
- **0.4.10** – Budgetfrågan lyder "Ungefär vilken budget har ni (i kronor)?".
- **0.4.9** – Namn och e-post ställs som två frågor i rutan ("Ditt namn?", "Din e-post?") i stället för ett formulär, följt av en bekräftelse.
- **0.4.8** – Servern avgör språket utifrån vad besökaren skriver, så engelska frågor får engelska svar. Flerval skickas med knappen Fortsätt i stället för efter en paus.
- **0.4.7** – Projekttyperna i briefen visas på svenska när besökaren skriver på svenska. Agenten kan inte längre avsluta med en fråga som inte går att besvara. Flerval markeras med "Välj ett eller flera". Texten "Tänker" och länken "Skicka som den är" är borta. Upp till åtta frågor per samtal.
- **0.4.6** – Bättre svenska och kortare frågor från agenten: en fråga i taget, utan förklaringar.
- **0.4.5** – Tidigare frågor och svar visas inte längre i rutan, briefen är kortare och ramen byter inte färg när rutan är aktiv.
- **0.4.4** – Sök efter uppdatering hittar en ny version direkt efter att den lagts upp, utan fem minuters fördröjning.
- **0.4.3** – Ett klick på ett svarsalternativ går vidare direkt. Där flera val kan gälla skickas de av sig själva en kort stund efter sista klicket.
- **0.4.2** – De växlande texterna i rutan visas varannan på engelska och varannan på svenska (går att stänga av).
- **0.4.1** – Gränsen per besökare räknas rätt (fast timme, 40 svar), gamla sparade gränser från 0.1 ersätts, tydligare text när gränsen nås och engelska som förvalt språk i widgeten.
- **0.4.0** – Fast rektangulär ruta där äldre frågor och svar tonas bort i överkant, briefen i egen kolumn, strömmande svar och tidmätning på inställningssidan.
- **0.3.0** – Uppdateringar från GitHub, med länken Sök efter uppdatering i tilläggslistan.
- **0.2.0** – Ombyggd till en agent: en tom ruta, följdfrågor med svarsalternativ, brief som byggs under samtalet, svenska och engelska.
- **0.1.0** – Första versionen: formulär med ett AI-utkast i ett steg.
