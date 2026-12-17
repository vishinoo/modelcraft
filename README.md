<p align="center"><img src="public/assets/logo.png" width="520" alt="Modelcraft"></p>

<p align="center">
  <b>A pixel-art game that teaches you financial modeling.</b><br>
  Learn each model one formula at a time, then race ten finance rivals to build it.
</p>

<h3 align="center"><a href="https://vishinoo.github.io/modelcraft/">▶ Play it free in your browser</a></h3>

<p align="center">
  <a href="https://github.com/vishinoo/modelcraft/actions/workflows/pages.yml"><img src="https://github.com/vishinoo/modelcraft/actions/workflows/pages.yml/badge.svg" alt="Site status"></a>
  <a href="https://github.com/vishinoo/modelcraft/actions/workflows/daily.yml"><img src="https://github.com/vishinoo/modelcraft/actions/workflows/daily.yml/badge.svg" alt="Daily model status"></a>
</p>

<p align="center"><img src="docs/demo.gif" width="800" alt="Typing a revenue formula, getting a typed number rejected, then racing Margo and beating Preston"></p>

You've just been hired as an analyst at Silvergirl & Co., and you've never built a model.
Nine finance masters want the firm's clients, and every dispute is settled the same way:
same model, same numbers, first correct spreadsheet wins.

## What it looks like

| Learn it with Dave | Race a rival to build it |
|---|---|
| ![A lesson on discount factors, with Dave explaining the formula](docs/learn.png) | ![A race against Covenant Carl on a debt schedule](docs/race.png) |
| **Find out who you're up against** | **Keep them waiting and they email you** |
| ![Dr. Groth shouting in front of whiteboards that say TV](docs/story.png) | ![An inbox with a taunt from Dr. Groth about the time value of your reply](docs/desk.png) |

## How it works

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

## Ten rivals, ten models

<p align="center"><img src="docs/rivals.png" width="800" alt="The ten rivals and the model each one teaches. The champion is a silhouette."></p>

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
