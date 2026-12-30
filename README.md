# Fjällmat

Gemensam matplanering för fjällveckan. Alla föreslår maträtter och röstar, de populäraste blir menyn, och menyn blir en inköpslista uträknad för så många ni är.

## Prova direkt

Dubbelklicka på `index.html`. Då körs appen i testläge och sparar bara i din egen webbläsare.

## Så läggs den upp för hela gänget

Det behövs två gratistjänster: **GitHub Pages** visar sidan och **Firebase Realtime Database** håller den gemensamma listan. Räkna med en kvart. Bara du som sätter upp det behöver konton.

### 1. Databasen (Firebase)

1. Gå till https://console.firebase.google.com och skapa ett projekt, till exempel `fjallmat`. Google Analytics kan du tacka nej till.
2. Öppna **Realtime Database** i menyn och välj **Skapa databas**. Välj plats Belgien (`europe-west1`) och **låst läge**.
3. Öppna fliken **Regler**, ersätt allt med innehållet i `database.rules.json` och tryck **Publicera**.
4. Kopiera databasens adress från fliken **Data**. Den ser ut ungefär så här: `https://fjallmat-1234-default-rtdb.europe-west1.firebasedatabase.app`
5. Klistra in adressen i `config.js`.

### 2. Sidan (GitHub Pages)

1. Skapa ett nytt, publikt repo på GitHub, till exempel `fjallmat`.
2. Välj **Add file → Upload files** och dra in allt i den här mappen, även mappen `vendor`.
3. Gå till **Settings → Pages**, välj **Deploy from a branch**, `main` och `/ (root)`, och spara.
4. Efter någon minut finns sidan på `https://DITT-NAMN.github.io/fjallmat/`.

### 3. Bjud in gänget

Öppna sidan, tryck **Skapa resan** och sedan **Kopiera länken till gänget**. Skicka länken i gruppchatten. Det är hela länken, med koden efter `#resa=`, som leder till er lista.

## Så fungerar det

- **Rösta.** Var och en kan rösta på så många rätter de vill. Föreslår du en rätt får den din röst.
- **Menyn.** Anger ni 6 middagar är det 6 rätter på menyn: först de som har en bestämd dag, sedan de med flest röster. Vid lika går den som föreslogs först före.
- **Ändra en rätt.** Tryck **Visa och ändra** på maträtten och sedan på det du vill ändra: namnet, beskrivningen, en ingrediens, texten eller länken. Det sparas när du trycker Enter eller någon annanstans. Mängderna gäller så många som ni är.
- **Dag och kock.** Tryck på **Ingen dag eller kock än** på en maträtt och välj datum, en eller flera kockar, eller båda. Alla kan ändra. Den som inte har öppnat sidan än går att skriva in med namn. Rätter med bestämd dag ligger först i datumordning och är alltid med på menyn, oavsett röster.
- **Efterrätt.** Tryck **Lägg till efterrätt** på en maträtt. Efterrätten hör ihop med rätten: när rätten är på menyn hamnar även efterrättens ingredienser på inköpslistan. Utan val blir det ingen efterrätt.
- **Inköpslistan.** Räknar med rätterna på menyn. Välj **Alla förslag** för att räkna med allt som är upplagt.
- **Antal personer.** Ändras antalet räknas alla mängder om direkt, för alla.
- **Samma vara slås ihop.** "2 gula lökar" i en rätt och "240 g gul lök" i en annan blir en rad.
- **Bocka av.** Bocken syns hos alla. Behövs mer av en vara som redan är köpt dyker bara mellanskillnaden upp.
- **Ändra en vara.** Tryck på mängden med pennan i inköpslistan. Skriv en ny mängd, till exempel "2 kg" eller "10 st", eller byt namn på varan. Ändringen gäller för alla. Ett nytt namn ändras också i recepten för rätterna på menyn. Blir ni fler, eller kommer det en rätt till, räknas skillnaden ovanpå en ändrad mängd.
- **Färg på maträtterna.** Vit: inget finns än. Gul: en del finns. Grön: allt finns, klart att laga. Raden med rutor visar en ruta per vara.
- **Tar med.** Det någon redan har hemma läggs under fliken **Tar med**, eller genom att trycka **Har redan** vid en vara på inköpslistan. Det dras av från listan och räknas som klart för rätten. Anger du en mängd dras bara den av, annars räknas det som att det räcker.
- **Mer att köpa.** Toapapper, frukost och annat som inte hör till en rätt skrivs in direkt i inköpslistan.

## Bra att veta

- Alla med länken kan ändra och ta bort. Det finns inga lösenord, så lägg inte länken öppet på nätet.
- Koden i länken finns inte i repot, så det gör inget att repot är publikt.
- Utan täckning i affären går det att bocka av så länge sidan är öppen. Ändringarna skickas när nätet är tillbaka.
- Vikter per styck och per dl är ungefärliga.

## Filerna

| Fil | Innehåll |
| --- | --- |
| `config.js` | Adressen till databasen, det enda du behöver ändra |
| `recipes.js` | De färdiga förslagen |
| `logic.js` | Tolkar ingredienser, räknar om och bygger inköpslistan |
| `store.js` | Sparar i Firebase, på claude.ai eller i webbläsaren |
| `app.js`, `index.html`, `style.css` | Själva sidan |
| `database.rules.json` | Säkerhetsreglerna för databasen |
| `vendor/` | Firebase 13.5.1 (Apache 2.0) |
