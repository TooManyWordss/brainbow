'use strict';
/* Globe Drop questions besides plain cities. kind|subject|place|country|lat|lon|tier (0 famous … 2 tricky)|continent
   kind: S historical site or landmark, M film setting, T show setting, B birthplace.
   Continent: E Europe, A Asia, F Africa, N North America, S South America, O Oceania. */
const GLOBE_PLACES=`
S|the Eiffel Tower|Paris|France|48.858|2.294|0|E
S|the Colosseum|Rome|Italy|41.890|12.492|0|E
S|the Statue of Liberty|New York|USA|40.689|-74.045|0|N
S|the Taj Mahal|Agra|India|27.175|78.042|0|A
S|the Great Pyramid|Giza|Egypt|29.979|31.134|0|F
S|the Great Wall at Badaling|Badaling|China|40.36|116.02|0|A
S|Machu Picchu|Cusco Region|Peru|-13.163|-72.545|0|S
S|Stonehenge|Wiltshire|United Kingdom|51.179|-1.826|0|E
S|Christ the Redeemer|Rio de Janeiro|Brazil|-22.952|-43.210|0|S
S|Big Ben|London|United Kingdom|51.501|-0.125|0|E
S|the Acropolis|Athens|Greece|37.972|23.726|0|E
S|Petra|Ma'an|Jordan|30.329|35.444|0|A
S|Angkor Wat|Siem Reap|Cambodia|13.413|103.867|0|A
S|Chichén Itzá|Yucatán|Mexico|20.684|-88.568|0|N
S|the Sagrada Família|Barcelona|Spain|41.404|2.174|0|E
S|Mount Rushmore|South Dakota|USA|43.879|-103.459|0|N
S|the Forbidden City|Beijing|China|39.916|116.397|0|A
S|the Kremlin|Moscow|Russia|55.752|37.618|0|E
S|the Golden Gate Bridge|San Francisco|USA|37.820|-122.478|0|N
S|the Western Wall|Jerusalem|Jerusalem|31.777|35.234|0|A
S|the Brandenburg Gate|Berlin|Germany|52.516|13.378|0|E
S|the Palace of Versailles|Versailles|France|48.805|2.120|0|E
S|Pompeii|Campania|Italy|40.750|14.487|1|E
S|the Hagia Sophia|Istanbul|Türkiye|41.009|28.980|1|E
S|the Alhambra|Granada|Spain|37.176|-3.588|1|E
S|Neuschwanstein Castle|Bavaria|Germany|47.558|10.750|1|E
S|Mont-Saint-Michel|Normandy|France|48.636|-1.511|1|E
S|the Easter Island statues|Rapa Nui|Chile|-27.125|-109.277|1|S
S|the Terracotta Army|Xi'an|China|34.385|109.273|1|A
S|Teotihuacan|State of Mexico|Mexico|19.692|-98.844|1|N
S|Abu Simbel|Aswan|Egypt|22.337|31.626|1|F
S|Borobudur|Central Java|Indonesia|-7.608|110.204|1|A
S|the Potala Palace|Lhasa|China|29.658|91.117|1|A
S|Uluru|Northern Territory|Australia|-25.345|131.036|1|O
S|the Golden Temple|Amritsar|India|31.620|74.877|1|A
S|Kinkaku-ji, the Golden Pavilion|Kyoto|Japan|35.039|135.729|1|A
S|Himeji Castle|Himeji|Japan|34.839|134.694|1|A
S|the Alamo|San Antonio|USA|29.426|-98.486|1|N
S|Independence Hall|Philadelphia|USA|39.949|-75.150|1|N
S|the Blue Domes of the Registan|Samarkand|Uzbekistan|39.655|66.976|1|A
S|the palace of Knossos|Crete|Greece|35.298|25.163|1|E
S|the ruins of Ephesus|Selçuk|Türkiye|37.939|27.341|1|A
S|the Nazca Lines|Nazca|Peru|-14.739|-75.130|1|S
S|Tikal|Petén|Guatemala|17.222|-89.624|1|N
S|Great Zimbabwe|Masvingo|Zimbabwe|-20.268|30.933|2|F
S|the rock churches of Lalibela|Lalibela|Ethiopia|12.032|39.043|2|F
S|Persepolis|Fars|Iran|29.935|52.890|2|A
S|the temples of Bagan|Bagan|Myanmar|21.172|94.860|2|A
S|the Sigiriya rock fortress|Matale|Sri Lanka|7.957|80.760|2|A
S|Göbekli Tepe|Şanlıurfa|Türkiye|37.223|38.922|2|A
S|Newgrange|County Meath|Ireland|53.695|-6.475|2|E
S|the ruins of Carthage|Tunis|Tunisia|36.853|10.323|2|F
S|Volubilis|Meknes|Morocco|34.072|-5.554|2|F
S|the pyramids of Meroë|River Nile State|Sudan|16.938|33.749|2|F
S|the obelisks of Aksum|Aksum|Ethiopia|14.131|38.719|2|F
S|Kilwa Kisiwani|Lindi|Tanzania|-8.958|39.522|2|F
S|Hampi|Karnataka|India|15.335|76.460|2|A
S|the Ajanta Caves|Maharashtra|India|20.552|75.701|2|A
S|the temples of Baalbek|Baalbek|Lebanon|34.007|36.204|2|A
S|Masada|Judean Desert|Israel|31.316|35.353|2|A
S|the oracle of Delphi|Delphi|Greece|38.482|22.501|2|E
S|the Meteora monasteries|Thessaly|Greece|39.722|21.631|2|E
S|Tiwanaku|La Paz Department|Bolivia|-16.555|-68.673|2|S
S|Chan Chan|Trujillo|Peru|-8.106|-79.075|2|S
S|the sacred city of Caral|Lima Region|Peru|-10.893|-77.520|2|S
S|the Cahokia mounds|Illinois|USA|38.655|-90.062|2|N
S|the Mesa Verde cliff dwellings|Colorado|USA|37.184|-108.489|2|N
S|Leptis Magna|Khoms|Libya|32.639|14.290|2|F

M|Ratatouille|Paris|France|48.86|2.35|0|E
M|Amélie|Paris|France|48.886|2.343|0|E
M|La La Land|Los Angeles|USA|34.05|-118.24|0|N
M|Slumdog Millionaire|Mumbai|India|19.08|72.88|0|A
M|Lost in Translation|Tokyo|Japan|35.69|139.69|0|A
M|Roman Holiday|Rome|Italy|41.90|12.50|0|E
M|Crazy Rich Asians|Singapore|Singapore|1.35|103.82|0|A
M|Notting Hill|London|United Kingdom|51.51|-0.20|0|E
M|The Hangover|Las Vegas|USA|36.17|-115.14|0|N
M|Night at the Museum|New York|USA|40.78|-73.97|0|N
M|Rocky|Philadelphia|USA|39.95|-75.17|0|N
M|Home Alone|Chicago|USA|41.88|-87.63|0|N
M|The Sound of Music|Salzburg|Austria|47.80|13.05|1|E
M|Parasite|Seoul|South Korea|37.57|126.98|1|A
M|City of God|Rio de Janeiro|Brazil|-22.95|-43.36|1|S
M|Good Will Hunting|Boston|USA|42.36|-71.06|1|N
M|Trainspotting|Edinburgh|United Kingdom|55.95|-3.19|1|E
M|Before Sunrise|Vienna|Austria|48.21|16.37|1|E
M|Amadeus|Vienna|Austria|48.21|16.37|1|E
M|RoboCop|Detroit|USA|42.33|-83.05|1|N
M|Run Lola Run|Berlin|Germany|52.52|13.40|1|E
M|Infernal Affairs|Hong Kong|China|22.32|114.17|1|A
M|Argo|Tehran|Iran|35.69|51.39|1|A
M|Roma|Mexico City|Mexico|19.42|-99.16|1|N
M|The Full Monty|Sheffield|United Kingdom|53.38|-1.47|2|E
M|Black Hawk Down|Mogadishu|Somalia|2.05|45.32|2|F
M|The Last King of Scotland|Kampala|Uganda|0.35|32.58|2|F
M|Hotel Rwanda|Kigali|Rwanda|-1.95|30.06|2|F
M|The Killing Fields|Phnom Penh|Cambodia|11.56|104.92|2|A
M|Once|Dublin|Ireland|53.35|-6.26|2|E
M|The Raid|Jakarta|Indonesia|-6.21|106.85|2|A
M|Evita|Buenos Aires|Argentina|-34.60|-58.38|2|S
M|The Impossible|Khao Lak|Thailand|8.64|98.25|2|A

T|Friends|New York|USA|40.73|-74.00|0|N
T|Breaking Bad|Albuquerque|USA|35.08|-106.65|0|N
T|Squid Game|Seoul|South Korea|37.57|126.98|0|A
T|Money Heist|Madrid|Spain|40.42|-3.70|0|E
T|Sherlock|London|United Kingdom|51.52|-0.16|0|E
T|Grey's Anatomy|Seattle|USA|47.61|-122.33|0|N
T|The Fresh Prince of Bel-Air|Los Angeles|USA|34.08|-118.45|0|N
T|The Office (US)|Scranton|USA|41.41|-75.66|1|N
T|The Sopranos|New Jersey|USA|40.74|-74.17|1|N
T|Dexter|Miami|USA|25.76|-80.19|1|N
T|The Wire|Baltimore|USA|39.29|-76.61|1|N
T|Cheers|Boston|USA|42.36|-71.07|1|N
T|Peaky Blinders|Birmingham|United Kingdom|52.48|-1.89|1|E
T|Narcos|Medellín|Colombia|6.24|-75.58|1|S
T|Lupin|Paris|France|48.86|2.34|1|E
T|Kim's Convenience|Toronto|Canada|43.65|-79.38|1|N
T|Shameless (US)|Chicago|USA|41.80|-87.67|1|N
T|The Office (UK)|Slough|United Kingdom|51.51|-0.59|2|E
T|Derry Girls|Derry|United Kingdom|55.00|-7.31|2|E
T|Chernobyl|Pripyat|Ukraine|51.40|30.06|2|E
T|Borgen|Copenhagen|Denmark|55.68|12.57|2|E
T|Gomorrah|Naples|Italy|40.85|14.27|2|E
T|Treme|New Orleans|USA|29.95|-90.07|2|N
T|The Bridge (Bron)|Malmö|Sweden|55.60|13.00|2|E

B|Taylor Swift|West Reading|USA|40.34|-75.95|0|N
B|Beyoncé|Houston|USA|29.76|-95.37|0|N
B|Rihanna|Saint Michael|Barbados|13.11|-59.61|0|N
B|Lionel Messi|Rosario|Argentina|-32.95|-60.65|0|S
B|Cristiano Ronaldo|Funchal|Portugal|32.65|-16.91|0|E
B|Shakira|Barranquilla|Colombia|10.97|-74.80|0|S
B|Barack Obama|Honolulu|USA|21.31|-157.86|0|O
B|Elvis Presley|Tupelo|USA|34.26|-88.70|0|N
B|Michael Jackson|Gary|USA|41.59|-87.35|0|N
B|Lady Gaga|New York|USA|40.77|-73.98|0|N
B|Adele|London|United Kingdom|51.59|-0.07|0|E
B|Jackie Chan|Hong Kong|China|22.28|114.15|0|A
B|Albert Einstein|Ulm|Germany|48.40|9.99|0|E
B|Wolfgang Amadeus Mozart|Salzburg|Austria|47.80|13.04|0|E
B|John Lennon|Liverpool|United Kingdom|53.41|-2.98|0|E
B|William Shakespeare|Stratford-upon-Avon|United Kingdom|52.19|-1.71|0|E
B|Leonardo DiCaprio|Los Angeles|USA|34.05|-118.24|0|N
B|Drake|Toronto|Canada|43.65|-79.38|0|N
B|Elon Musk|Pretoria|South Africa|-25.75|28.19|0|F
B|Manny Pacquiao|Kibawe|Philippines|7.57|124.99|0|A
B|Justin Bieber|London, Ontario|Canada|42.98|-81.25|1|N
B|Usain Bolt|Sherwood Content|Jamaica|18.38|-77.63|1|N
B|Bob Marley|Nine Mile|Jamaica|18.29|-77.34|1|N
B|Freddie Mercury|Stone Town|Tanzania|-6.16|39.19|1|F
B|Arnold Schwarzenegger|Thal, near Graz|Austria|47.07|15.36|1|E
B|Mahatma Gandhi|Porbandar|India|21.64|69.61|1|A
B|Audrey Hepburn|Brussels|Belgium|50.85|4.35|1|E
B|Keanu Reeves|Beirut|Lebanon|33.89|35.50|1|A
B|Pablo Picasso|Málaga|Spain|36.72|-4.42|1|E
B|Marie Curie|Warsaw|Poland|52.23|21.01|1|E
B|Anne Frank|Frankfurt|Germany|50.11|8.68|1|E
B|Ludwig van Beethoven|Bonn|Germany|50.74|7.10|1|E
B|Napoleon Bonaparte|Ajaccio|France|41.93|8.74|1|E
B|Martin Luther King Jr.|Atlanta|USA|33.75|-84.39|1|N
B|Walt Disney|Chicago|USA|41.92|-87.72|1|N
B|LeBron James|Akron|USA|41.08|-81.52|1|N
B|Novak Djokovic|Belgrade|Serbia|44.79|20.45|1|E
B|Roger Federer|Basel|Switzerland|47.56|7.59|1|E
B|Björk|Reykjavik|Iceland|64.15|-21.94|1|E
B|Jungkook of BTS|Busan|South Korea|35.18|129.08|1|A
B|Hugh Jackman|Sydney|Australia|-33.87|151.21|1|O
B|Ryan Reynolds|Vancouver|Canada|49.28|-123.12|1|N
B|Sachin Tendulkar|Mumbai|India|19.08|72.88|1|A
B|Virat Kohli|Delhi|India|28.61|77.21|1|A
B|Frida Kahlo|Coyoacán|Mexico|19.35|-99.16|1|N
B|Sean Connery|Edinburgh|United Kingdom|55.95|-3.19|1|E
B|Pelé|Três Corações|Brazil|-21.70|-45.26|2|S
B|Nelson Mandela|Mvezo|South Africa|-31.95|28.51|2|F
B|Vincent van Gogh|Zundert|Netherlands|51.47|4.66|2|E
B|Leonardo da Vinci|Vinci|Italy|43.79|10.93|2|E
B|Galileo Galilei|Pisa|Italy|43.72|10.40|2|E
B|Isaac Newton|Woolsthorpe|United Kingdom|52.81|-0.63|2|E
B|Charles Darwin|Shrewsbury|United Kingdom|52.71|-2.75|2|E
B|Winston Churchill|Woodstock, Oxfordshire|United Kingdom|51.84|-1.36|2|E
B|Frédéric Chopin|Żelazowa Wola|Poland|52.26|20.31|2|E
B|Nikola Tesla|Smiljan|Croatia|44.57|15.32|2|E
B|Mother Teresa|Skopje|North Macedonia|42.00|21.43|2|E
B|Malala Yousafzai|Mingora|Pakistan|34.77|72.36|2|A
B|Abraham Lincoln|Hodgenville|USA|37.57|-85.74|2|N
B|Oprah Winfrey|Kosciusko|USA|33.06|-89.59|2|N
B|Dolly Parton|Sevierville|USA|35.87|-83.56|2|N
B|Mohamed Salah|Nagrig|Egypt|30.93|30.93|2|F
B|Neymar|Mogi das Cruzes|Brazil|-23.52|-46.19|2|S
B|Rafael Nadal|Manacor|Spain|39.57|3.21|2|E
B|Margot Robbie|Dalby|Australia|-27.18|151.26|2|O
B|Charlize Theron|Benoni|South Africa|-26.19|28.32|2|F
B|Priyanka Chopra|Jamshedpur|India|22.80|86.20|2|A
B|Céline Dion|Charlemagne|Canada|45.72|-73.48|2|N
B|Lupita Nyong'o|Mexico City|Mexico|19.43|-99.13|2|N
B|Harry Styles|Redditch|United Kingdom|52.31|-1.94|2|E
B|Ed Sheeran|Halifax|United Kingdom|53.72|-1.86|2|E
B|Salma Hayek|Coatzacoalcos|Mexico|18.13|-94.46|2|N
`.trim().split('\n').filter(Boolean).map(s=>{ const p=s.split('|');
  return {kind:p[0],q:p[1],name:p[2],country:p[3],lat:+p[4],lon:+p[5],tier:+p[6],cont:{E:'Europe',A:'Asia',F:'Africa',N:'North America',S:'South America',O:'Oceania'}[p[7]]}; });
