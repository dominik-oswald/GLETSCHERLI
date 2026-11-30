// Englische Fassung (britische Schreibweise). Deutsch steht in index.html (data-i18n) und in
// 03_Story_Skript.md (Hintergründe, über data/llm_kontext.json). Bei Textänderungen beide pflegen.

export const EN = {
  skip: 'Skip to content',
  wordmark: 'Two Glaciers',
  navLabel: 'Chapters',
  langLabel: 'Language',
  nav1: 'Introduction', nav2: 'Records', nav3: 'Standouts', nav4: 'Comparison', nav5: 'Outlook', nav6: 'Conversation',

  heroAlt: 'The Great Aletsch Glacier on a bright day: a broad stream of ice between mountains, with rocks and grass in front.',
  heroCaption: 'Great Aletsch Glacier, Fieschertal',
  heroTitle: 'Two glaciers, one climate',
  heroLead: 'That is how much thinner the Great Aletsch Glacier has become since 1927, averaged over its whole surface.',
  heroPizol: 'The Pizol Glacier has lost 86 per cent of its area since 1961. In 1961 it was the size of about 36 football pitches; in 2022, about five.',
  heroPizolCap: 'Pizol Glacier, area from the 1961 survey (0.259 km², dashed) and the 2022 survey (0.035 km², filled), to scale (GLAMOS).',

  introTitle: 'Two glaciers introduce themselves',
  introLead: 'Both have been measured for more than a hundred years. They will tell you themselves what is in their data.',
  introAletsch: 'Hello. I am the Aletsch, the largest glacier in the Alps: 75.8 square kilometres, from 1,646 to 4,113 metres above sea level. The ice I have lost since 1927 would fill a cube with sides 1.8 kilometres long. I am slow. You will see that in a moment.',
  roleAletsch: 'the archivist',
  fCanton: 'Location', fHeight: 'Elevation', fArea: 'Area', fSince: 'Records since',
  fAletschCanton: 'Canton of Valais, Bernese Alps',
  fAletschArea: '75.8 km² (2023), 1927: 92.1 km²',
  fAletschSince: 'length since 1870, mass balance since 1914/15, volume since 1927',
  introPizol: 'And I am the Pizol. St. Gallen Oberland, most recently 2,646 to 2,729 metres. I am roughly four thousand times smaller than him. Fast, though. Unfortunately also at disappearing.',
  rolePizol: 'the seismograph',
  fPizolCanton: 'Canton of St. Gallen',
  fPizolArea: '0.014 km² (glacier inventory 2022), 1961: 0.26 km²',
  fPizolSince: 'length since 1893/94, mass balance 2007 to 2021, volume 1961 to 2022',

  mrTitle: 'The long record',
  mrLead: 'Glaciers are measured in three ways. Here is only as much method as the story needs.',
  mLength: 'Length',
  mLengthDd: 'How far has the tongue advanced or retreated? Usually measured once in autumn, from fixed points in front of the ice.',
  mBalance: 'Mass balance',
  mBalanceDd: 'How much snow is added in winter, how much melts away in summer? Winter plus summer gives the year. A minus means more was lost than gained.',
  mVolume: 'Volume',
  mVolumeDd: 'Every few years the whole glacier is surveyed from the air. Area and change in thickness follow from that.',
  mAletsch: 'In spring the survey teams dig pits into my snow and weigh it. That is my winter balance. In autumn they read off stakes in the ice how much has melted. That is my summer balance.',
  mPizol: 'Exactly the same for me. Only shorter: my mass balance exists from 2007 to 2021. They have measured my length since 1894, though.',

  lenTitle: 'Every measurement of the glacier tongue is one square',
  lenKeyBack: 'retreated', lenKeyFwd: 'advanced', lenKeyZero: 'unchanged',
  len0: 'Since 1894 the Aletsch tongue has retreated by 3.2 kilometres, the Pizol’s by about 500 metres. The way there tells more than the distance.',
  len1: 'Look at my squares. My tongue has been measured 133 times, and 132 times it was shorter than the year before.',
  len2: 'And mine fidget. I advanced 37 times. 1947 minus 74 metres, 1948 plus 53, 1949 minus 80. I react, that’s all.',
  len3: 'Highlighted: every measurement in which the tongue got longer. For the Pizol there are 37, for the Aletsch a single one, in 2019. More on that later.',
  bgOpen: 'Background: 1948',

  balTitle: 'Mass balance: one square per year',
  bal0: 'The Aletsch mass balance goes back to 1915 without a gap, the longest record in Switzerland. One row is a decade. The darker a square, the more he lost that year.',
  bal1a: 'In 18 of 111 years he gained more snow than melted away. Those years are hollow.',
  bal1: 'In the 1910s, four out of five years were positive. In the seventies and eighties there were still seven. Since 1990: none.',
  bal2: 'Averaged over 30 years, winter has barely changed. Summer has.',
  bal3: 'On average I even get a little more snow today than a hundred years ago. But in summer 61 per cent more melts away. Winter is not the problem.',
  bal4: 'I can only speak for fifteen years, to his right. I was not positive in any of them. Not one. And from 2022 nobody weighed me any more.',
  bal5: 'At the end of summer every glacier has a line: above it lies snow from the past winter, below it bare ice. New ice can only form above this snow line. Now the squares show: was the snow line above the glacier’s highest point?',
  bal6: 'Never for me. My snow line averaged 2,932 metres in 1915 to 1944 and 3,083 in the last thirty years. I reach above 4,000 metres. There is still room at the top.',
  bal7: 'Not for me. In eleven of fifteen years the snow line was above my summit. Then I had not a single square metre of old snow left in autumn.',
  bgOpen2011: 'Background: 2011',
  tableBalance: 'Mass balance and length as a table',

  auTitle: 'Standout years',
  auLead: 'The years that stand out in the data. Each one has background notes, and you can ask the glaciers about it directly.',
  evTitle: 'Mass balance, one square per year',
  bg: 'Background',
  ask: 'Ask about this',
  askBoth: 'Ask both',
  e1921t: 'The missing winter',
  e1921n: 'In 1921 the Aletsch received less snow than in any other measured year: 261 millimetres. The year ended at −2,170 millimetres. That remained his record loss for 96 years.',
  e1921v: 'Back then it was not the heat. It was the missing snow. To this day it is my year with the least winter.',
  e60t: 'The small one advances',
  e60n: 'Between 1960 and 1999 the Pizol advanced twelve times, once by 161 metres in two years (1964 to 1966). In the same period the Aletsch had nine years with a positive mass balance, highlighted here. His tongue still retreated in every single measurement.',
  e60p: 'Nobody measured my mass balance back then. But you can see it in the Aletsch: less melted in summer in those decades. That was enough for me, and just like that, I got longer.',
  e60a: 'In 1965 I had plus 801 millimetres. My tongue: minus 63 metres. What arrives at the top takes a very long time to reach the bottom. That is how I explain it to myself, at least.',
  e1987t: 'The last gain',
  e1987n: '1987 was the last year in which the Aletsch gained: plus 25 millimetres, just. Since 1988 every year has been negative, 38 years in a row.',
  e1987v: 'Plus 25 millimetres. That is two and a half centimetres of water. I did not know then that it would be the last time.',
  e2003t: 'The heatwave summer',
  e2003n: 'In the heatwave summer of 2003 the Aletsch lost 2,015 millimetres, at the time the second-largest loss since 1915. Today 2003 ranks only fourth. Both tongues retreated about the same distance: Aletsch 28 metres, Pizol 30 metres.',
  e2003v: 'The same as the big one. Except that my 30 metres were a fair chunk of me.',
  e2006t: 'The biggest jump',
  e2006n: 'In 2006 the Aletsch tongue retreated by 114.6 metres, further than in any other measured year. The mass balance was bad, but no record: 12th place.',
  e2006v: 'My tongue does not go by the calendar. What broke off in 2006 had been building up for many years. My measurements cannot tell you more than that.',
  e2009t: 'Record snow, still a loss',
  e2009n: 'In 2009 the Aletsch received the most winter snow of his entire record: 1,987 millimetres. Then almost twice as much melted away in summer (−3,667 millimetres), the second-strongest melt ever. The Pizol lost less than the Aletsch that year.',
  e2009v: 'For once I was better off. Minus 1,313 against minus 1,680. I’ll take what I can get.',
  e2019t: 'A gain that isn’t one',
  e2019n: 'In 133 measurements the Aletsch tongue advanced exactly once: in 2019, by 5.5 metres. Of all years, one with a mass balance of −1,708 millimetres.',
  e2019v: 'I do not know why. My data do not explain it. It was certainly not growth; I lost too much that year.',
  e2022t: 'The record year',
  e2022n: 'In 2022 the Aletsch lost 2,866 millimetres, more than ever since 1915. Summer melt was a record, the snow line was higher than ever at 3,545 metres, and only 15 per cent of his area still had winter snow in autumn.',
  e2022a: 'My tongue only showed it later: minus 17 metres up to July 2022, minus 37 the year after, minus 64 the year after that. I am slow. But I forget nothing.',
  e2022p: 'There is no mass balance for me for 2022 any more. Only the tongue: minus 8.1 metres. More on that shortly.',
  q1921: 'What happened in 1921?',
  q1960: 'Why did you grow in the sixties?',
  q1987: 'What changed after 1987?',
  q2003: 'What happened in 2003?',
  q2006: 'Why did your tongue retreat so far in 2006?',
  q2009: 'Which of you lost more in 2009, and why?',
  q2019: 'How can your tongue have got longer in 2019?',
  q2022: 'What happened in 2022?',

  vgTitle: 'Same climate, two reactions',
  vgLead: 'From 2007 to 2021 both glaciers were measured every year. These fifteen years can be compared directly.',
  scaleLabel: 'Display',
  scaleEqual: 'Same size',
  scaleArea: 'Real area',
  cmp0: 'Per square metre they lost almost the same on average: the Aletsch 1,252 millimetres a year, the Pizol 1,188.',
  cmp0v: 'See? I’m no worse at being a glacier. Per square metre.',
  cmp1: 'Drawn the same size, they look the same. At real scale the Aletsch was about 4,100 times larger in 2021: 78 square kilometres against 0.019. The Pizol is a dot.',
  cmp2: 'One square is one per cent of the 2007 area. In the same fifteen years the Aletsch shrank by 1.4 per cent. The Pizol by 77 per cent.',
  cmp2v: 'For me it was an edge. For him it was almost everything.',
  bgOpen2017: 'Background: 2016 to 2019',
  cmp3: 'Now a filled square shows one per cent of the area that still had winter snow in autumn. Only there can new ice form. For the Aletsch it was 54 per cent on average, for the Pizol 4. And yet the Pizol got more snow in winter (+1,467 against +1,345 millimetres).',
  cmp3v: 'More snow than the big one. And all of it melted. I simply lie too low for this climate. I have no top left.',
  cmp4: 'Year by year, side by side. 2014 and 2021 were mild years for the Aletsch: −386 and −183 millimetres. In the same years the Pizol lost 3.2 and 3.3 times as much.',
  cmp4v: 'In a good year I top up a little at the top. He has no top where he could top up.',
  bgOpen2014: 'Background: 2014 and 2021',
  cmpOutro: 'The Pizol reacts within a year. The Aletsch within decades. That is why the small one clearly shows today what is only slowly becoming visible in the big one. That is an interpretation, not a measurement, but all the data above fit it.',
  cmpOutroP: 'I am the seismograph. He is the archive.',
  cmpOutroA: 'And the archive is writing very thick chapters right now.',

  bandAlt: 'The Great Aletsch Glacier seen from the Bettmerhorn at dusk, sweeping in a wide curve through the mountains.',
  bandCaption: 'Great Aletsch Glacier from the Bettmerhorn',
  abTitle: 'Outlook and context',
  abLead: 'What do the data mean for the future? On the left, what has been measured. On the right, what a model calculates.',
  abMeasured: 'Measured',
  ab1: 'Over the last 30 years the Aletsch lost 1,228 millimetres a year on average, three times as much as in 1915 to 1944. He has not had a positive year since 1988. His tongue has become a kilometre shorter since 2000.',
  ab1a: '−418 mm per year', ab1b: '−188 mm per year', ab1c: '−1,228 mm per year',
  abModel: 'Model, not a measurement',
  ab2: 'A 2019 study ran the Aletsch through the Swiss climate scenarios up to 2100. One square is one per cent of his ice volume today.',
  scenarioLabel: 'Scenario',
  scParis: 'Paris targets', scMid: 'Medium emissions', scHigh: 'Very high emissions', scNow: 'Climate as in 2008 to 2018',
  abSource: 'Source: Jouvet, G. & Huss, M. (2019): Future retreat of Great Aletsch Glacier. Journal of Glaciology 65 (253), 869-872. CH2018 scenarios, calculated from 2017.',
  abAletsch: 'I read two things in these calculations. Some of it is already decided, because my tongue is still reacting to past decades. And how much of me remains is not decided. Between 40 per cent and almost nothing there is a choice.',
  abPizolTitle: 'The Pizol no longer needs a scenario',
  abPizolMb: 'measured 2007 to 2021, then discontinued',
  abPizolLen: 'still observed, most recently 2024: −7.0 m',
  abPizolVol: 'last survey July 2022: 12.6 m thinner on average since 1961',
  abPizolText: 'In 2019 experts decided to let the measurement programme run out; that same autumn a public farewell ceremony was held on the glacier. This is not in the measurement data but in reports by SRF and GLAMOS.',
  abPizolV: 'I have been considered extinct since 2022, the experts say. They still measure me anyway. I take that as a compliment.',
  bgOpenEnd: 'Background: end of the Pizol measurements',

  tkTitle: 'Ask them yourself',
  tkLead: 'You have seen what was measured. Perhaps you noticed something we did not explain. Both answer from their measurement data. And if they do not know something, they say so.',
  tkHelloA: 'Ask me about a year, any year since 1915. I wrote it down.',
  tkHelloP: 'Or ask me. But quickly.',
  tkReply: 'Answer each other',
  tkToLabel: 'Ask whom',
  tkTo: 'To',
  tkBoth: 'both',
  tkPointClear: 'remove',
  tkLabel: 'Your question',
  tkPlaceholder: 'What happened in 2022?',
  tkSend: 'Ask',
  tkExamples: 'For example',

  footerTitle: 'Two glaciers, one climate',
  fSources: 'Data',
  fPhotos: 'Photos',
  fNote: 'Note',
  fNoteText: 'A year is the hydrological year: 2022 means October 2021 to September 2022. The conversations are run by a language model (Claude) based on the measurement data.',
  fCredit: 'ZHdK, Data Visualization, 3rd semester. The data are freely available at glamos.ch.',
  close: 'Close',
  bgNote: '[extern] means: not from the GLAMOS measurement data, but from another source.',
};

export const BG_TITLES = {
  1921: ['1921: Der Winter, der fehlte', '1921: The missing winter'],
  1948: ['1948: Das beste Jahr', '1948: The best year'],
  '1960er': ['1960 bis 1999: Vorstösse des Pizol', '1960 to 1999: the Pizol advances'],
  1987: ['1987: Das letzte Plus', '1987: The last gain'],
  2003: ['2003: Der Hitzesommer', '2003: The heatwave summer'],
  2006: ['2006: Der grösste Sprung', '2006: The biggest jump'],
  2009: ['2009: Rekordschnee, trotzdem Verlust', '2009: Record snow, still a loss'],
  2011: ['2011: Schneegrenze über dem Gipfel', '2011: Snow line above the summit'],
  '2014-2021': ['2014 und 2021: Gute Jahre, nicht für alle', '2014 and 2021: Good years, not for everyone'],
  '2017-2018': ['2016 bis 2019: Absturz des Pizol', '2016 to 2019: the Pizol collapses'],
  2019: ['2019: Ein Plus, das keines ist', '2019: A gain that isn’t one'],
  '2021-ende': ['Ende der Pizol-Messungen', 'End of the Pizol measurements'],
  2022: ['2022: Das Rekordjahr', '2022: The record year'],
};

// Hintergründe auf Englisch. Deutsche Vorlage: 03_Story_Skript.md (zwischen den hintergrund-Markern).
export const HINTERGRUND_EN = {
  1921: `**What happened.** In winter 1920/21 the Aletsch received only 261 mm water equivalent of snow, less than in any other of the 111 measured years. Summer melt (−2,431 mm) was high but not extreme (rank 17). The year ended at −2,170 mm; the snow line lay at 3,305 m, and only 34 % of the area still had old snow in autumn. [extern] 1921 was a pronounced drought year across large parts of Europe.

**In context.** Rank 3 of the largest losses since 1915, after 2022 and 2017. From 1921 to 2017, for 96 years, it was the record. Unlike today, the loss came mainly from missing snow. The Pizol has no mass balance for 1921; its tongue retreated 16 m that year, the Aletsch’s 30 m.

**Measurement and certainty.** Aletsch values from this period rely on few measurement points and are extrapolated by GLAMOS to the whole glacier with a model. Individual years are therefore less certain than today; that 1921 was an extreme year is robust.`,
  1948: `**What happened.** 1948 was the best year in the entire Aletsch record: +1,030 mm. Lots of snow (+1,574 mm) and a very weak summer (−544 mm; only three years melted less). 77 % of the area stayed snow-covered. A year earlier, in 1947, the Aletsch had still lost −1,538 mm.

**In context.** Despite the record gain, the Aletsch tongue retreated by 7 m in 1948. The Pizol advanced 53 m that same year, after −74 m in 1947 and before −80 m in 1949. This shows the difference between the two: the small one reacts immediately and in both directions; for the big one, a single good year never reaches the tongue.

**Measurement and certainty.** The Pizol length values from this period have imprecise dates (flag “x” in GLAMOS). Swings of a few dozen metres a year on very small glaciers can also come from avalanche snow lying at the tongue; that is a possible explanation the data do not prove.`,
  '1960er': `**What happened.** Between 1960 and 1999 the Pizol tongue advanced in twelve observations, most strongly in 1964 to 1966 (+161 m) and 1977 to 1978 (+81 m). The 1961 to 1968 survey shows it even got 0.9 m thicker on average. In the same years the Aletsch had nine positive years (1960, 1965, 1975, 1977, 1978, 1980, 1981, 1984, 1987), but its tongue retreated in every observation, for example by 137 m in 1964 to 1966.

**In context.** After 1950 and until the mid-1980s the climate was more favourable for glaciers: the mean Aletsch balance in 1955 to 1984 was −188 mm a year, against −418 mm in 1915 to 1944. Small glaciers like the Pizol quickly turn such a phase into length. For large valley glaciers the signal takes decades to reach the tongue, which is why the Aletsch simply kept retreating. This explanation is an interpretation from glaciology; the data show the pattern, not the exact delay. Since 2000 there have been only three small positive values (+9.7 m in 2004, +1.3 m in 2014, +0.3 m in 2016).

**Measurement and certainty.** The Pizol values up to 1998 have imprecise dates, and several observations span two or three years. The direction (forward and back) is clear; the individual metres are uncertain.`,
  1987: `**What happened.** In 1987 the Aletsch closed at +25 mm, practically balanced. It is the last positive year in its record.

**In context.** Since 1988 all 38 years have been negative. For comparison: from 1955 to 1984, 10 of 30 years were positive, and in the 1980s still 4 of 10. Since 1990 it is none of 36. The Pizol was never positive in its 15 measured years (2007 to 2021).

**Measurement and certainty.** +25 mm lies within the measurement uncertainty; 1987 can also be called “balanced”. The run of 38 loss years, on the other hand, is unambiguous.`,
  2003: `**What happened.** The Aletsch lost −2,015 mm in 2003, with summer melt of −3,090 mm. The winter was average (+1,075 mm). The snow line rose to 3,275 m, and only 38 % of the area stayed snow-covered. [extern] Summer 2003 was then the hottest in Switzerland since records began, with long heatwaves in June and August.

**In context.** 2003 was at the time the second-largest loss since 1915 (after 1921). It now ranks 4th, behind 2022, 2017 and 1921. The Aletsch tongue retreated 28 m, the Pizol’s 30 m. There is no mass balance for the Pizol in 2003 yet.

**Measurement and certainty.** For 2003 the Aletsch record is based on field measurements, and the tongue was measured with an exact date (ETH Zurich). The values are considered reliable.`,
  2006: `**What happened.** Between September 2005 and September 2006 the Aletsch tongue retreated by 114.6 m, further than in any other observation since 1870. The 2006 mass balance of −1,660 mm was bad but not extreme (rank 12 of 111).

**In context.** The biggest jump of the tongue does not fall in the worst year. That fits its inertia: the tongue shows the sum of many years, not a single year. Since 2000 the tongue has lost 1,007 m in total, almost a third of its entire retreat since 1870 (−3,387 m). Why it was so much in 2006 of all years, the data do not show. It is possible that a thinned section of the tongue broke away all at once; that is a guess.

**Measurement and certainty.** Exact ETH measurement with dates (15.9.2005 to 5.9.2006). The tongue’s elevation rose from 1,565 m to 1,599 m that year.`,
  2009: `**What happened.** In winter 2008/09 the Aletsch received +1,987 mm of snow, the highest winter value in the whole record. In summer −3,667 mm melted away, the second-strongest melt since 1915 (only 2022 was stronger). Result: −1,680 mm. The Pizol received +1,723 mm, lost −3,036 mm in summer and closed at −1,313 mm.

**In context.** A record winter is not enough when summer is that strong. 2009 is one of nine years (out of fifteen) in which the Pizol lost less per square metre than the Aletsch. One possible explanation (an interpretation): the Aletsch has a long tongue reaching down to about 1,650 m, where melt is very strong in warm summers; the Pizol lies entirely at about 2,600 to 2,800 m. Even so, the Pizol’s accumulation area in 2009 was only 1 %, the Aletsch’s 50 %.

**Measurement and certainty.** Both glaciers were measured in the field in 2009. Mass balance is a value per square metre; it does not follow that the Pizol was “better off” in 2009. Relative to its size it lost far more.`,
  2011: `**What happened.** In 2011 the snow line on the Pizol lay at 3,035 m, its highest point at 2,779 m. So the line was 256 m above the entire glacier; the accumulation area was 0 %. The winter was weak (+939 mm), the summer strong (−3,129 mm). At −2,190 mm it was the worst Pizol year on record. The Aletsch lost −1,786 mm (rank 7). [extern, to check] Spring 2011 was exceptionally warm and dry in Switzerland.

**In context.** A snow line above the summit means: no snow from the past winter survived the summer, and no new ice could form anywhere. That was not an exception for the Pizol: in 11 of 15 measured years the snow line lay above its highest point, and on average it had 4 % accumulation area. For the Aletsch the snow line was never above its highest point; even in 2022 (3,545 m), 15 % stayed snow-covered.

**Measurement and certainty.** On such a small glacier the snow line is extrapolated from the measurements; a value above the summit is a calculated value. The statement “no old snow on the glacier” is measured independently of it (accumulation area 0 %).`,
  '2014-2021': `**What happened.** 2014 (−386 mm) and 2021 (−183 mm) were the two mildest Aletsch years since 2007; across the whole record 2021 ranks only 78th of 111. The Pizol lost −1,253 mm and −611 mm in the same years. Its accumulation area: 1 % (2014) and 2 % (2021). The Aletsch’s: 65 % and 60 %.

**In context.** In mild years plenty of snow stays at the top of the Aletsch and can turn into ice. The Pizol no longer has that “top”; even a mild summer melts almost all its winter snow. That is why it lost 3.2 and 3.3 times as much as the Aletsch in those years. Averaged over all 15 years, both lost almost the same per square metre (Aletsch −1,252, Pizol −1,188 mm).

**Measurement and certainty.** Field measurements on both. The annual values of the two glaciers are only moderately related (correlation 0.57 over 2007 to 2021).`,
  '2017-2018': `**What happened.** According to the mass balance file, the Pizol’s area fell from 0.061 km² (2016/17) to 0.037 km² (2018) and 0.026 km² (2019), a drop of 58 % in three years. In 2017 (−1,586 mm) and 2018 (−1,731 mm, summer −3,671 mm, its strongest melt) it had 0 % accumulation area. The tongue retreated 48 m in 2016 to 2018. The Aletsch lost −2,205 mm in 2017 (rank 2 since 1915) and −1,287 mm in 2018; its tongue retreated 80 m and 63 m.

**In context.** For the Aletsch, 2017 and 2018 were bad years; for the Pizol, the beginning of the end. [extern] In 2019 it was decided to let the Pizol measurement programme run out, because the glacier had become too small and broken up to deliver representative data.

**Measurement and certainty.** The areas in the mass balance file are not re-surveyed every year; 2016 and 2017 have the same value. The direction is unambiguous; the exact year-by-year allocation of the area loss is not.`,
  2019: `**What happened.** Between 27.9.2018 and 4.9.2019 the Aletsch tongue was measured 5.5 m longer. It is the only positive value among 133 observations since 1870. The 2019 mass balance was strongly negative at −1,708 mm (rank 10).

**In context.** A real advance is not plausible with that much mass loss; the following year the tongue retreated 9 m again. The GLAMOS data contain no explanation. Possible causes include a different measurement date (2018 was measured at the end of September, 2019 at the start of September), debris or dead ice at the tip of the tongue, or a changed position of the measurement point. These are guesses.

**Measurement and certainty.** Exact measurement with dates. The value is measured, but its meaning is unclear. That is why the story treats it as an outlier, not a turnaround.`,
  '2021-ende': `**What happened.** 2021 is the last year with a mass balance for the Pizol: −611 mm, area 0.019 km², elevation 2,646 to 2,729 m. After that, GLAMOS release 2025 contains no mass balance. The length change is still measured: −8.1 m (2022), −5.2 m (2023), −7.0 m (2024). The last volume survey is from 15.7.2022: since 1961 the glacier has become 12.6 m thinner on average, and its area fell from 0.259 to 0.035 km².

**In context.** [extern] In 2019 it was decided to let the measurement programme run out. On 22 September 2019 a public farewell ceremony with around 250 participants was held on the glacier. According to a 2025 scientific paper, the Pizol lost 98 % of its volume in 18 years and has been considered extinct since 2022; a small remnant of ice lies under debris.

**Measurement and certainty.** Depending on the file, the 2021/22 area is 0.014, 0.019 or 0.035 km²; the files use different outlines. The end of the mass balance is not a data error but a decision.`,
  2022: `**What happened.** The Aletsch lost −2,866 mm in 2022, more than ever since 1915. The winter was average (+1,075 mm, rank 48), the summer at −3,941 mm the strongest on record. The snow line was at 3,545 m, higher than ever, and only 15 % of the area still had old snow in autumn, less than ever. [extern] For Switzerland as a whole, 2022 was the year with the largest glacier loss since records began (about 6 % of the ice volume): a low-snow winter on many glaciers, Saharan dust in March, several heatwaves.

**In context.** The 2017 record (−2,205 mm) was exceeded by about 30 %. The tongue reacted with a delay: the measurement from 29.7.2021 to 13.7.2022 shows −17 m (most of the record summer came after it), then −37 m to August 2023 and −64 m to August 2024. There is no mass balance for the Pizol in 2022 any more; its tongue retreated 8.1 m.

**Measurement and certainty.** Field measurements, converted by GLAMOS to the fixed date of 30.9.2022. The value is considered reliable. The 2022 tongue measurement was taken in July, so it only partly shows the 2022 summer.`,
};
