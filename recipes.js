// Förslagen under "Välj ett förslag". Alla mängder är i gram och gäller 4 personer.
// Lägg till egna genom att kopiera ett block. i: "gram namn, gram namn, …"
{
const build = (list, prefix) => list.map((r, k) => ({
  id: prefix + k, name: r.name, tag: r.tag || '', time: r.time, how: r.how, servings: 4,
  ingredients: r.i.split(', ').map(s => { const m = s.match(/^(\S+) (.+)$/); return { n: m[2], a: +m[1], u: 'g' }; })
}));

window.RECIPES = build([
  { name: 'Tacos', time: 35, i: '500 nötfärs, 30 tacokrydda, 320 tortillabröd, 200 nachochips, 200 riven ost, 230 tacosås, 300 gräddfil, 280 majs, 350 gurka, 300 tomat, 200 isbergssallad, 120 rödlök',
    how: 'Bryn färsen, rör i kryddan och 150 g vatten och låt puttra i 5 minuter. Skär grönsakerna under tiden och värm bröden.' },
  { name: 'Spaghetti med köttfärssås', time: 45, i: '400 spaghetti, 500 nötfärs, 240 gul lök, 10 vitlök, 180 morot, 800 krossade tomater, 50 tomatpuré, 20 olivolja, 80 parmesan, 2 oregano',
    how: 'Fräs lök, vitlök och riven morot i oljan, bryn färsen och häll på tomaterna. Låt puttra minst 25 minuter och koka pastan på slutet.' },
  { name: 'Renskav med potatismos', time: 40, i: '480 renskav, 250 champinjoner, 120 gul lök, 300 vispgrädde, 20 soja, 1000 potatis, 200 mjölk, 60 smör, 150 lingonsylt',
    how: 'Bryn svamp, lök och skav på hög värme. Häll i grädde och soja och låt puttra i 10 minuter. Mosa potatisen med varm mjölk och smör.' },
  { name: 'Korv stroganoff', time: 25, i: '600 falukorv, 240 gul lök, 60 tomatpuré, 300 vispgrädde, 15 senap, 20 smör, 320 ris',
    how: 'Strimla och bryn korv och lök, rör i tomatpuré och senap. Häll på grädden, låt puttra i 5 minuter och servera med ris.' },
  { name: 'Linsgryta med kokos', tag: 'Vegansk', time: 35, i: '300 röda linser, 400 kokosmjölk, 400 krossade tomater, 240 gul lök, 15 vitlök, 20 ingefära, 12 curry, 20 rapsolja, 20 grönsaksbuljong, 150 spenat, 70 lime, 320 ris',
    how: 'Fräs lök, vitlök, ingefära och curry. Tillsätt linser, tomater, kokosmjölk, buljong och 400 g vatten och koka i 20 minuter. Rör ner spenaten och smaka av med lime.' },
  { name: 'Chili sin carne', tag: 'Vegetarisk', time: 45, i: '400 kidneybönor, 400 svarta bönor, 800 krossade tomater, 320 paprika, 240 gul lök, 15 vitlök, 280 majs, 6 spiskummin, 3 chilipulver, 20 mörk choklad, 200 gräddfil, 320 ris',
    how: 'Fräs lök, vitlök, paprika och kryddor. Häll i tomater och bönor, låt puttra i 30 minuter och rör ner majs och choklad på slutet.' },
  { name: 'Raclette', time: 40, i: '800 racletteost, 1200 potatis, 200 lufttorkad skinka, 200 salami, 200 cornichons, 200 syltlök, 320 paprika',
    how: 'Koka potatisen med skalet på. Smält osten i racletteugn eller i skivor på plåt i ugnen och häll den över potatis och tillbehör.' },
  { name: 'Ostfondue', tag: 'Vegetarisk', time: 30, i: '400 gruyère, 400 emmentaler, 300 vitt vin, 15 majsstärkelse, 5 vitlök, 600 baguette, 300 äpple, 200 cornichons',
    how: 'Värm vinet med vitlöken. Vänd riven ost i majsstärkelsen, rör ner den lite i taget på låg värme tills den är slät och doppa bröd och äpple.' },
  { name: 'Ärtsoppa och pannkakor', time: 100, i: '500 gula ärtor, 350 rimmat fläsk, 240 gul lök, 2 timjan, 60 senap, 180 vetemjöl, 600 mjölk, 180 ägg, 50 smör, 150 jordgubbssylt, 200 vispgrädde',
    how: 'Lägg ärtorna i blöt kvällen före. Koka dem med fläsk, lök, timjan och 1500 g vatten i cirka 90 minuter. Vispa mjöl, mjölk och ägg till smet och stek pannkakorna i smör.' },
  { name: 'Krämig laxpasta', time: 25, i: '500 laxfilé, 400 pasta, 300 vispgrädde, 150 spenat, 10 vitlök, 100 citron, 60 parmesan, 20 smör',
    how: 'Koka pastan. Fräs vitlök i smör, häll i grädde och tärnad lax och sjud i 5 minuter. Vänd ner spenat, citron, parmesan och pasta.' },
  { name: 'Röd currygryta med kyckling', time: 30, i: '600 kycklinglårfilé, 400 kokosmjölk, 50 röd currypasta, 320 paprika, 250 broccoli, 20 fisksås, 70 lime, 20 rapsolja, 320 ris',
    how: 'Fräs currypastan i oljan, bryn kycklingen och häll på kokosmjölken. Låt puttra i 12 minuter, lägg i grönsakerna de sista 5 och smaka av med fisksås och lime.' },
  { name: 'Hamburgare med klyftpotatis', time: 45, i: '600 nötfärs, 280 hamburgerbröd, 1000 potatis, 100 cheddar, 200 tomat, 100 isbergssallad, 120 rödlök, 100 ketchup, 120 majonnäs, 150 saltgurka, 30 rapsolja',
    how: 'Vänd potatisklyftorna i olja och rosta dem i 225 grader i 35 minuter. Forma fyra biffar, stek dem hårt, lägg på osten och värm bröden.' },
  { name: 'Hemgjord pizza', time: 60, i: '600 vetemjöl, 25 jäst, 40 olivolja, 400 krossade tomater, 375 mozzarella, 200 kokt skinka, 200 champinjoner, 2 oregano, 10 salt',
    how: 'Rör ut jästen i 380 g ljummet vatten, knåda med mjöl, salt och olja och låt jäsa i 40 minuter. Kavla ut, toppa och grädda i 250 grader i cirka 10 minuter.' },
  { name: 'Pyttipanna', time: 35, i: '1200 potatis, 400 falukorv, 200 bacon, 240 gul lök, 240 ägg, 300 inlagda rödbetor, 40 smör',
    how: 'Tärna allt smått. Stek potatisen gyllene i smör för sig, stek sedan korv, bacon och lök och blanda. Servera med stekt ägg och rödbetor.' },
  { name: 'Gulaschsoppa', time: 120, i: '600 högrev, 600 potatis, 320 paprika, 240 gul lök, 15 vitlök, 400 krossade tomater, 50 tomatpuré, 12 paprikapulver, 4 kummin, 20 köttbuljong, 150 gräddfil, 400 lantbröd',
    how: 'Bryn köttet i småbitar med lök och kryddor. Koka det mört med tomater, buljong och 1000 g vatten i 75 minuter och lägg i potatis och paprika de sista 25.' }
], 'r');

// Förslagen under "Lägg till efterrätt" på en maträtt.
window.DESSERTS = build([
  { name: 'Kladdkaka med grädde', time: 35, i: '50 smör, 60 ägg, 105 strösocker, 45 vetemjöl, 15 kakao, 4 vaniljsocker, 150 vispgrädde',
    how: 'Smält smöret och rör ner resten utom grädden. Grädda i smord form i 175 grader i 15 till 20 minuter, kakan ska vara kladdig i mitten. Låt svalna och servera med vispad grädde.' },
  { name: 'Våfflor med sylt och grädde', time: 30, i: '180 vetemjöl, 300 mjölk, 90 smör, 6 bakpulver, 150 jordgubbssylt, 200 vispgrädde',
    how: 'Vispa mjöl, bakpulver och mjölk till en slät smet och rör ner smält smör. Grädda i varmt våffeljärn och servera med sylt och vispad grädde.' },
  { name: 'Äppelsmulpaj med vaniljsås', time: 45, i: '600 äpple, 90 vetemjöl, 60 havregryn, 85 strösocker, 100 smör, 2 kanel, 300 vaniljsås',
    how: 'Skiva äpplena i en form och strö över kanel. Nyp ihop mjöl, gryn, socker och smör till smulor och lägg över. Grädda i 225 grader i cirka 25 minuter.' },
  { name: 'Chokladfondue med frukt', time: 15, i: '200 mörk choklad, 150 vispgrädde, 300 banan, 300 clementin, 100 marshmallows',
    how: 'Värm grädden, ta den från värmen och rör ner hackad choklad tills såsen är slät. Doppa frukt och marshmallows.' },
  { name: 'Glass med varma hallon', time: 10, i: '500 vaniljglass, 400 frysta hallon, 40 strösocker',
    how: 'Koka upp hallon och socker och låt sjuda i 3 minuter. Häll såsen varm över glassen.' },
  { name: 'Stekta bananer med glass', time: 15, i: '600 banan, 30 smör, 40 råsocker, 50 hasselnötter, 500 vaniljglass',
    how: 'Dela bananerna på längden och stek dem i smör och socker tills de är gyllene. Servera med glass och hackade nötter.' }
], 'e');
}
