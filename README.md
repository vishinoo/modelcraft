# Modelcraft

**A pixel-art game about building financial models.** You've just been hired as an
analyst at Silvergirl & Co. Eight finance masters want its clients, and every dispute
is settled the same way: same model, same numbers, first correct spreadsheet wins.

Play it at **[vishinoo.github.io/modelcraft](https://vishinoo.github.io/modelcraft/)**.

![Modelcraft](public/assets/logo.png)

- **Story mode.** An email arrives, your boss teaches you the model, then you race.
  Beat all eight challengers and you play the champion.
- **Daily challenge.** One new sheet a day, the same for everyone.
- **Endless.** New companies and harder sheets until you stop.

| Round | Rival | Model |
|---|---|---|
| 1 | Winston Van Dorn, old money | Burn and runway |
| 2 | Margo Multiples, equity research | Trading comps |
| 3 | Sterling Synergy, M&A | Accretion / dilution |
| 4 | Covenant Carl, leveraged finance | Debt schedule and covenants |
| 5 | Rex Cheung, international finance | Currency consolidation |
| 6 | Dr. Gordon Groth, valuation | DCF with WACC |
| 7 | Preston Vance III, private equity | Leveraged buyout |
| 8 | Max Drawdown, hedge fund | Positions and fees |
| 9 | The champion | Three-statement model |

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
builds every lesson and a month of generated puzzles from their answer keys, checks
each answer is accepted, and checks that a hard-coded copy of it is refused.

## Running it

```bash
npm start      # zero dependencies; open the printed URL
npm test
```

## Why I built it

Modelling interviews are timed and done from a blank sheet, and the only way to
get fast is reps. I wanted the reps to feel like a game, and building the formula
engine myself was the best way to find out how a spreadsheet actually works.
