/* MODELCRAFT lore: why each rival is the way they are, and what they email you while you put off their fight.
   rumour: what Dave has heard, shown before you win. truth: what you find out, shown after.
   taunts: sent in order until you beat them. rematch: sent if you lose. All of them count towards the mail cap. */
(function (G) {
  const MC = G.MC;
  const T = (subject, time, ...body) => ({ subject, time, body });
  const lore = {
    founder: {
      rumour: 'This isn’t his first company. Ask him about the first one and he starts talking about ice baths.',
      truth: 'His first company had twelve people, and he found out it was broke when his card was declined at their lunch. He talks fast so nobody asks him for a number.',
      taunts: [
        T('did u get my email', '12:04 AM', 'it says delivered. it doesn’t say “scared” but I can read between the lines.', 'runway model. you. me. {company}. clock’s ticking bro. literally, that’s what runway is.'),
        T('I told LinkedIn you’re ducking me', '12:31 AM', '“Humbled to announce a finance firm is afraid of me.” 14 likes. one is my mum.', 'accept the fight and I’ll edit the post.'),
        T('ok now I’m worried', '1:15 AM', 'are you ok?? did you quit?? do you want a job??', 'I can pay you in equity and snacks. mostly snacks. FIGHT ME.'),
      ],
      rematch: T('gg ez', '11:59 PM', 'I beat a professional. I’m putting it on a hoodie.', 'run it back whenever. tip from a winner: next month starts where this month ended. I learned that at like 11:40.'),
    },
    oldmoney: {
      rumour: 'He rings nine times a day. I used to think he was checking on the money. I think he’s checking somebody’s there.',
      truth: 'In 1987 his father lost half the trust in an afternoon, came home and said everything was fine. Winston has been frightened of the word “fine” ever since. He trusts numbers.',
      taunts: [
        T('Have you received my letter?', '5:40 PM', 'I have had no reply. In my experience, silence means it has all gone.', 'Kindly accept my challenge, or confirm that I am ruined.'),
        T('I have looked out of the window', '6:20 PM', 'You were not coming up the drive. I kept looking for an hour. The soup went cold.', 'My grandfather fought a duel in less time than this. He lost, but he was punctual.'),
        T('Are you “fine”?', '7:05 PM', 'Your Mr. Dividend tells me you are “fine”. Nobody is ever fine. My father was fine.', 'Come and race me. I should rather lose to a number than wait for one.'),
      ],
      rematch: T('I am so sorry I won', '5:55 PM', 'I have never beaten anybody at anything and I did not care for it.', 'Do try again. And take the fee before the spending, dear. I noticed you hesitated.'),
    },
    research: {
      rumour: 'Forty-one Buys and no Sells. There was a Sell once. Somebody took it out of the archive.',
      truth: 'She wrote one Sell. She was right and the company folded, but by then she’d been moved to a desk by the lifts for upsetting them. She has said Buy ever since.',
      taunts: [
        T('RE: RE: RE: RE: your client', '6:40 AM', 'Circling back. Then circling back on that.', 'You haven’t accepted. I’ve noted it as “management declined to comment”.'),
        T('Initiating coverage: You', '7:10 AM', 'Rating: Hold. As in, I have been on hold.', 'Key risk: cowardice. Catalyst: opening this email and pressing Fight.'),
        T('Price target cut', '8:25 AM', 'I have lowered my target on you from “promising” to “lunch order”.', 'It’s six peers and a median, darling. My intern did one between lifts. I mean floors.'),
      ],
      rematch: T('Post-race note (40 pages)', '6:20 AM', 'Summary: I won. Pages 2 to 40: charts of me winning.', 'You forgot that debt goes in and cash comes out. Page 31. Nobody reads page 31. You should.'),
    },
    banker: {
      rumour: 'He does all his deals at 2 AM and he never opens page 3 of a pitch book. He can’t look at it.',
      truth: 'In his first year he told a meeting their deal was dilutive. They did it anyway and put him on logos for six years. He hasn’t checked a deal since.',
      taunts: [
        T('any updates??', '2:26 AM', 'kid. it’s been fifteen minutes. in M&A that’s a quarter.', 'client’s asking where you are. I said “aligned”. get aligned.'),
        T('Fwd: Fwd: pls advise', '2:58 AM', 'looping myself back in for visibility.', 'if you don’t accept I’m telling the board we won “by default”. I’ve closed deals that way. two of them.'),
        T('page 3 is waiting', '3:44 AM', 'the logos are crooked. they’re calling your name. I did six years of logos and I can hear them.', 'race me or align them. your choice.'),
      ],
      rematch: T('great effort!! (logos attached)', '4:02 AM', 'loved the hustle. hated the result. page 3, one pixel to the left.', 'and kid, off the record: count the new shares before you divide. nobody ever told me either.'),
    },
    credit: {
      rumour: 'He hasn’t smiled since 2008. There’s a photo of a factory in his top drawer. I didn’t ask.',
      truth: 'In 2008 a friend swore his earnings were good, and Carl lent on his word. The factory closed and four hundred people lost their jobs. He tests everything now.',
      taunts: [
        T('Notice', '8:15 PM', 'You have not responded. Your grace period is now running.', 'It’s five years of debt. It won’t bite. I might.'),
        T('Second notice', '8:45 PM', 'Interest is accruing on my patience. Opening balance: low.', 'I tested your covenant to show up. You’re in breach.'),
        T('Event of default', '9:30 PM', 'I’m still at my desk. I’m always at my desk. You’re the one who’s late.', 'Come and do the schedule. I’d sooner you got it wrong here than somewhere it counts.'),
      ],
      rematch: T('Reservation of rights', '10:10 PM', 'You lost. I’m not calling the loan. Yet.', 'Interest goes on the opening balance. Check it, then check it again. I didn’t once.'),
    },
    fx: {
      rumour: 'He talks like he’s never been wrong. People who’ve never been wrong don’t check everything twice.',
      truth: 'In his first week he turned one rate upside down on an open call, and Victor laughed at him in front of four offices. He moved thirteen hours away and made sure it never happened again.',
      taunts: [
        T('It is already tomorrow here', '9:25 PM', 'I’ve had a whole extra day to be better than you. I used it.', 'Still no answer. Shall I send the challenge in a simpler currency?'),
        T('I waited. I do not wait.', '10:10 PM', 'In the time you’ve spent not replying I closed Tokyo, ate, and closed Tokyo again for fun.', 'One you divide, one you multiply. Is that what’s frightening you?'),
        T('Do call back', '11:45 PM', 'The line’s very quiet. I’d like it noted that I don’t mind.', 'I do mind. Nobody here is any good. Accept.'),
      ],
      rematch: T('As forecast', '10:30 PM', 'I won. I checked. Then I checked again. I always do, and you should too.', 'Say it aloud before you touch a rate: “how many of what, per what?” Now come back and bore me less.'),
    },
    valuation: {
      rumour: 'Two PhDs, and there’s a photo of a little bookshop taped to his whiteboard. He goes quiet if you look at it.',
      truth: 'His mother asked what her bookshop was worth. He spent four years perfecting the beta, and she sold it in the third. He likes terminal value because you can’t be late for forever.',
      taunts: [
        T('The time value of your reply', '4:10 AM', 'A reply today is worth more than a reply tomorrow. Yours is now worth very little.', 'I have discounted it at 9%. I attach nothing, as there is nothing left.'),
        T('A growing perpetuity of silence', '4:55 AM', 'If you go on ignoring me at a constant rate, forever, the present value is an insult.', 'The formula converges. My patience does not.'),
        T('On lateness', '5:30 AM', 'I once took four years over one number. I would not recommend it.', 'Come now. An approximate DCF today beats a perfect one after the shop has been sold. Forget I said shop.'),
      ],
      rematch: T('Results, peer reviewed (by me)', '3:59 AM', 'I finished first. The result is significant at every level.', 'Your terminal value wanted discounting too. Everyone forgets. It is not here yet, so it is not worth what it says.'),
    },
    pe: {
      rumour: 'There are two Prestons before him, and each one has a building with his name on it. This one’s got a boat. He brings up the boat a lot.',
      truth: 'His grandfather built the firm and his father doubled it. Preston borrowed against it. He has never owned anything outright, so he can’t stop buying.',
      taunts: [
        T('you there sport', '9:50 AM', 'sent you a challenge, got nothing. even my lenders write back.', 'LBO. today. the tide goes out at noon and so do I.'),
        T('raising my bid', '10:30 AM', 'accept now and I’ll throw in a towel with my initials on it. they’re also my father’s initials. and his father’s.', 'final offer. until the next one.'),
        T('going hostile', '11:15 AM', 'fine. I’ve bought the café under your office. with debt. your coffee now has a management fee.', 'race me and I’ll consider a divestiture.'),
      ],
      rematch: T('welcome aboard (kidding)', '12:20 PM', 'told my father I won. he said “won what”. anyway.', 'follow the cash sport. every dollar that pays down debt is a dollar you own at the exit. I read that somewhere.'),
    },
    fund: {
      rumour: 'He used to sleep. They say he stopped on one particular night, and nobody’ll tell me which.',
      truth: 'He slept through one night in his second year and woke up down thirty-one percent. He took his fee that year anyway, and he’s been awake ever since.',
      taunts: [
        T('Position?', '4:07 PM', 'You’ve read the first email. I can see that you have.', 'No position is also a position. A bad one.'),
        T('Shorting you', '4:31 PM', 'Opened a short on your nerve. Already up 12%.', 'Accept the fight and squeeze me.'),
        T('3:12 AM', '3:12 AM', 'You’re asleep. I’m not. I fell asleep once.', 'Five positions and the fees. Be here at the open.'),
      ],
      rematch: T('Closed', '4:45 PM', 'You lost. I’ve booked the gain and charged for it.', 'A short makes money when the price falls. Flip the sign. Again.'),
    },
    cfo: {
      rumour: 'He wasn’t always like this. Ada Silvergirl trained him, and the year he beat her for the Cup, she left that same week. He’s never said a word about it.',
      truth: 'He beat his teacher and she was gone by Friday. He decided that whoever loses has to go, and he’s been shouting so nobody would find out he was scared of it. Ada had just retired.',
      taunts: [
        T('I CAN SEE YOU READING THIS', '6:04 PM', 'You’re twenty feet away. I can see the back of your head.', 'It’s not a clever head. Get in here.'),
        T('RE: My office. Now.', '6:09 PM', 'What part of “now” was unclear? It’s three letters.', 'Income, cash, balance sheet. Or have you only got the nerve for two of them?'),
        T('Thirty-one years', '6:38 PM', 'People have walked up to that door and turned round. I heard every one of them go.', 'I’m not going to shout. The door’s open.'),
      ],
      rematch: T('Black. Two sugars.', '7:00 PM', 'You lost. The kettle’s by the printer.', 'You’re still here. Good. I mean, GET BACK TO WORK. An increase in receivables USES cash.'),
    },
  };
  for (const b of MC.story.bosses) {
    const { rumour, truth, taunts, rematch } = lore[b.id];
    Object.assign(b, { rumour, truth });
    b.taunts = [...taunts, { ...rematch, lost: true }].map((m, i) => ({ id: `taunt-${b.id}-${i + 1}`, boss: b.id, ...m }));
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
