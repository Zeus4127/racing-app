/* Track Edge research notes (te-archive.js). A dated, hand-written record: it is NOT updated by the nightly data.
   Every figure here is copied unchanged from the page as it stood on the live site. Views read it from here and print it
   through te-stats.js, always with its count. "bets" is the count for the whole test (learning and unseen races together);
   the notes did not record the split. Change a figure, date or commission here and every page follows. */
window.TE_ARCHIVE = {
  asOf: "2026-12-03", firstGraded: "2026-11-17", learn: "2024-25", unseen: "Jan to Oct 2026", commission: 0.08, bookShare: 0.78,
  races: 122477, ideas: 860000, passed: 0,
  /* name, bet, grade, bets, learn %, unseen % at Betfair, unseen % at a bookmaker, note, live paper style */
  rules: [
    { name: "Sandown box 1, races before 9 pm", bet: "place", grade: "C", bets: 1753, learn: 10.7, unseen: 26, book: 15.4, note: "Failed its locked test on older races. Paper test only.", style: "Sandown box 1 to PLACE, races before 9pm" },
    { name: "Sandown box 1, every race", bet: "place", grade: "C", bets: 3027, learn: 5.2, unseen: 14, book: 4.9, note: "The same rule without the time limit. Its early-races version failed its locked test.", style: "" },
    { name: "Q Straight safest dog", bet: "place", grade: "B", bets: 1303, learn: 3.1, unseen: 5.8, book: 2, note: "The dog the market rates most likely to place at Q Straight.", style: "" },
    { name: "Combined system (all the rule picks)", bet: "place", grade: "C", bets: 15300, learn: 0.3, unseen: 2.1, book: -3.6, note: "All the place rules together, one bet per race.", style: "Combined system (the stars)" },
    { name: "One bet per race (the site's pick)", bet: "place", grade: "C", bets: 13396, learn: 0, unseen: 1.9, book: -3.8, note: "The strongest rule that fits each race.", style: "" },
    { name: "Short favourite to place", bet: "place", grade: "C", bets: 2336, learn: -0.6, unseen: -1.6, book: -3.1, note: "Favourite under $1.50 with a close 2nd favourite.", style: "" },
    { name: "Box 1 / box 8 system, version 2", bet: "place", grade: "C", bets: 6734, learn: -1.3, unseen: -0.5, book: -5.9, note: "Box 1 if $6 or less, else box 8 if $8 or less, with exactly one short-priced neighbour.", style: "" },
    { name: "Box 1 as the best inside dog", bet: "win", grade: "D", bets: 37770, learn: -5, unseen: -2.2, book: -11.5, note: "Box 1 to win when it is the best-backed of boxes 1 to 4. None of its versions passed a locked test.", style: "Inside & box 1 agree at Sandown, to WIN" },
    { name: "2nd favourite to place", bet: "place", grade: "D", bets: 2639, learn: 0.1, unseen: -5.1, book: -13.5, note: "Favourite $2.50 to $3.50 with a close 2nd favourite.", style: "" },
    { name: "3rd favourite with a clear run", bet: "win", grade: "D", bets: 12617, learn: -3.5, unseen: -5.2, book: -17.3, note: "A one-night league leader that did not last.", style: "" },
    { name: "3rd favourite in the widest box", bet: "win", grade: "D", bets: 14953, learn: -15.6, unseen: -9.2, book: -20.9, note: "Another one-night leader.", style: "" },
    { name: "Every favourite", bet: "win", grade: "D", bets: 106425, learn: -4.1, unseen: -4.5, book: -12.4, note: "The baseline: back every favourite.", style: "" },
    { name: "Box 1, every race", bet: "place", grade: "D", bets: 103612, learn: -6.4, unseen: -4.4, book: -12.4, note: "Blind box 1 betting.", style: "" },
    { name: "Box 8, every race", bet: "place", grade: "D", bets: 102666, learn: -7.2, unseen: -7.7, book: -16.5, note: "The widest box, every race.", style: "" }
  ],
  /* paper systems shown on Today: name, what it does, league style it is tracked under */
  systems: [
    ["The combined system", "One place bet when a race fits our tested rules (Sandown box 1, Q Straight, and others).", "Combined system (the stars)"],
    ["Sandown box 1 to win", "At Sandown, paper-test box 1 when it's the best of the inside dogs. Failed its locked test on older races.", "Inside & box 1 agree at Sandown, to WIN"],
    ["Sandown box 1 to place, before 9 pm", "At Sandown, box 1 to place in the races before 9 pm. Failed its locked test on older races: a paper test now.", "Sandown box 1 to PLACE, races before 9pm"],
    ["Box 1 near the favourite", "Box 1 is the best inside dog, close to favourite, with a mid-priced dog beside it. Failed its locked test.", "Inside & box 1 agree, near the fav, box 2 mid-priced, to WIN"],
    ["SA at night", "SA tracks after 5 pm: box 1 when it's the best inside dog. Failed its locked test.", "Inside & box 1 agree, SA night, to WIN"],
    ["Grade 6", "Grade 6 races: box 1 when it's the best inside dog. Too small to pay after the cut in its locked test.", "Inside & box 1 agree, grade 6, to WIN"],
    ["Box 1 / box 8 system", "Box 1 if $8 or less, else box 8, else the 2nd favourite. To place.", "our system"],
    ["Top 5 safe", "The 5 races a day where most ways of picking agree on a safe placer.", "Top 5 safe"]
  ],
  funnel: [["860,000+", "rule versions tried on free public data", 100], ["14,063", "in the one big overnight grid", 80], ["27", "looked good on the learning races", 58], ["0", "cleared the luck bar for that many tries", 40], ["2", "leads kept under watch on paper", 40]],
  waiting: [
    ["Q Straight safest dog to place", "Its forward paper test is running. It gets one look at 300 bets."],
    ["Place picks for most dog and gallops races", "Sealed before the start. Each paper-trial filter gets one look at 300 bets."],
    ["Late price moves", "Backing dogs that firmed late failed its forward test. One opposite idea is on a paper trial."],
    ["Horse jockey, trainer and barrier rules", "The free history has none of these, so they are logged daily. A rule needs about 2 to 3 months of logging first."],
    ["Sandown box 1 at $4.50 or shorter", "A steadier version of the Sandown rule, tracked on paper. Its parent rule failed its locked test."]
  ],
  dropped: [
    ["Fitted model with value staking", "Named more placers than the raw average, but flat stakes lost on the unseen year. The notes did not record a count, so no figure is shown."],
    ["Fading the tipsters", "No tipster was shown to profit, and betting against them likely loses too."],
    ["Weather and track condition", "No pattern that held on unseen races."],
    ["A clear run beside the dog", "Empty or slow neighbouring boxes did not add anything the price had not."],
    ["Odd or even races, time of day, day of week", "Gaps inside the noise. None passed."],
    ["Tightening the Sandown rule", "Extra filters did worse on unseen races than the plain rule."],
    ["Exacta prices as a guide", "They did not point to winners or placers the win price had missed."]
  ],
  news: [
    ["2026-12-03", "Grades re-checked. No rule is grade A: Sandown box 1 before 9 pm failed its locked test on older races and is now a paper test, Watch only. Since 2 Dec most dog and gallops races also get a place pick sealed before the start, tracked on paper."],
    ["2026-11-19", "Honest labels replace the star: every pick is Proven, On trial or Watch only, with its paper record."],
    ["2026-11-17", "Get the app: install Track Edge on your phone home screen from the top bar."],
    ["2026-11-17", "New Progress page, and a three-tap race finder on Today and Races."],
    ["2026-11-17", "Every signal now has an evidence grade from A to D, from a re-test of every rule."],
    ["2026-11-17", "New Scorecard, Paper tools and Lab pages."],
    ["2026-11-16", "The daily league: many ways of picking, scored on every race. Paper log: log your own paper tests."],
    ["2026-11-15", "Live prices and same-day results switched on."]
  ]
};
