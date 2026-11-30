// Englische Hintergrundtexte und Titel (aus V3 übernommen). Deutsch steht in data/llm_kontext.json → hintergrund.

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
