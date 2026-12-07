# Modelcraft

**Speedrun financial models.** Seven levels, from a coffee cart's P&L to a
leveraged buyout, each built from blank cells in a spreadsheet that runs in the
browser and against a par time. Get the numbers right, then get them faster.

| # | Level | Par |
|---|---|---|
| 1 | Coffee cart P&L | 2:30 |
| 2 | Income statement | 7:00 |
| 3 | Balance sheet and cash flow | 10:00 |
| 4 | Discount rate (WACC) | 3:00 |
| 5 | Discounted cash flow | 6:00 |
| 6 | Leveraged buyout | 7:00 |
| 7 | Trading comps | 5:00 |

## The interesting part: a spreadsheet engine from scratch

There is no spreadsheet library underneath. `public/engine.js` is a tokenizer,
parser and evaluator for Excel-style formulas:

- Cell and range references, including absolute and mixed (`$B$3`, `E$2`, `C2:D2`)
- Thirty functions, including the finance ones: `NPV`, `IRR`, `PMT`, `SUMPRODUCT`,
  `IF`, `IFERROR`, `ROUND`
- Excel-style errors that propagate through dependent cells

**It grades the way a modelling test does.** A cell is marked on its formula, not
just its value: typing the right number in as a hard-code is rejected, and common
mistakes (a wrong sign, a missed reference) are caught and named.

The same engine runs in the browser and under Node, so a test suite (`npm test`)
builds every level from its answer key, checks each answer is accepted, and checks
that a hard-coded copy of it is refused.

## Running it

```bash
npm start      # zero dependencies; open the printed URL
npm test
```

## Why I built it

Modelling interviews are timed and done from a blank sheet, and the only way to
get fast is reps. I wanted the reps to feel like a game, and building the formula
engine myself was the best way to find out how a spreadsheet actually works.
