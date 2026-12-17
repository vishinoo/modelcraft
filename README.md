# Modelcraft

**A pixel-art game about building financial models.** You've just been hired as an
analyst at Silvergirl & Co. Nine finance masters want its clients, and every dispute
is settled the same way: same model, same numbers, first correct spreadsheet wins.

Play it at **[vishinoo.github.io/modelcraft](https://vishinoo.github.io/modelcraft/)**.

![Modelcraft](public/assets/logo.png)

- **Story mode.** An email arrives, your manager Dave teaches you the model, then you race.
  Beat all nine challengers and you play the champion.
  Every rival has a reason for being the way they are, and you find it out by winning.
  Put a fight off and they'll email you about it.
- **The inbox.** Your mom, your landlord and his rats, two friends, a gym and a delivery
  driver all write between fights. A headhunter sends side quests about your own money.
  Mail is rationed by round, so you only hear more by winning.
- **Pressure.** In a fight, a wrong formula hands your rival ten seconds.
- **Daily challenge.** One new sheet a day, the same for everyone. A scheduled GitHub Action
  builds it, checks every answer and publishes it (`scripts/daily.js`).
- **Endless.** New companies and harder sheets until you stop.

| Round | Rival | Model |
|---|---|---|
| 1 | Brayden Blitz, startup founder | Burn and runway |
| 2 | Winston Van Dorn, old money | Family trust |
| 3 | Margo Multiples, equity research | Trading comps |
| 4 | Sterling Synergy, M&A | Accretion / dilution |
| 5 | Covenant Carl, leveraged finance | Debt schedule and covenants |
| 6 | Rex Cheung, international finance | Currency consolidation |
| 7 | Dr. Gordon Groth, valuation | DCF with WACC |
| 8 | Preston Vance III, private equity | Leveraged buyout |
| 9 | Max Drawdown, hedge fund | Positions and fees |
| 10 | The champion | Three-statement model |

## The interesting part: a spreadsheet engine from scratch

There is no spreadsheet library underneath. `public/engine.js` is a tokenizer,
parser and evaluator for Excel-style formulas:

- Cell and range references, including absolute and mixed (`$B$3`, `E$2`, `C2:D2`)
- Over ninety functions, including `NPV`, `IRR`, `PMT`, `RATE`, `SUMPRODUCT`,
  `SUMIFS`, `XLOOKUP`, `IF`, `IFERROR` and `ROUND`
- Excel's keyboard: point with the arrow keys, F4 to lock, Ctrl+R and Ctrl+D to fill,
  Alt+= for AutoSum, Ctrl+Enter, Ctrl+[ to trace. The Shortcuts button lists them all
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
