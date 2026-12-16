/* MODELCRAFT inbox: everyone in your life who isn't a boss. Each contact has a running story told in order,
   delivered at random times. Colt, the headhunter, also sends side quests: short guided sheets about your own money.
   MC.inbox = { people, mails, texts }. A mail may set from: n (not before n bosses are beaten) or quest: lesson id. */
(function (G) {
  const MC = G.MC;
  const people = {
    mom: { name: 'Mom', role: 'worried about you', app: 'Text message' },
    it: { name: 'Ian from IT', role: 'IT Help Desk, sub-basement', app: 'Help desk' },
    landlord: { name: 'Mr. Grubb', role: 'your landlord', app: 'Text message' },
    harold: { name: 'Harold', role: 'your friend, a professional clown', app: 'Text message' },
    kumar: { name: 'Kumar', role: 'your friend, a professional dancer', app: 'Text message' },
    gym: { name: 'Brick', role: 'your gym', app: 'Text message' },
    food: { name: 'Dee', role: 'your delivery driver', app: 'Delivery' },
    scout: { name: 'Colt Hargrove', role: 'headhunter', app: 'Email' },
    cal: { name: 'Calendar', role: 'it knows where you are', app: 'Calendar', tile: ['31', '#2563eb'] },
  };

  const M = (who, subject, time, ...body) => ({ who, subject, time, body });
  const list = [
    // Mom: always worried
    M('mom', 'Are you eating?', '7:04 AM', 'Are you eating? You look thin in your LinkedIn photo.', 'I showed it to your aunt. She also thinks you look thin.', 'Love, Mom'),
    M('mom', 'I read an article', '6:31 AM', 'It said people who sit all day turn into chairs. I may have skimmed it.', 'Please stand up. Are you standing? Send a photo of you standing.'),
    M('mom', 'Who is Max Drawdown', '9:12 PM', 'You mentioned him on the phone. I looked it up and it says it’s the worst loss from the top to the bottom.', 'Why is there a man named that? Why are you near him?'),
    M('mom', 'Your landlord called me', '8:20 AM', 'He asked if you were “with the rats or against them”. I said against.', 'Was that right? I’ve been up all night.'),
    M('mom', 'Soup', '5:55 PM', 'I posted you soup. The man at the post office said you can’t post soup.', 'We will see who’s right on Thursday.'),
    M('mom', 'RE: Soup', '10:02 AM', 'The man at the post office was right.', 'If an envelope arrives, wear gloves. And a scarf, it’s cold.'),
    M('mom', 'I’m proud of you', '11:11 PM', 'I told the whole street you’re in a World Cup. They think it’s football. I let them.', 'Eat something green. Not the soup.'),

    // Ian: something is in the walls
    M('it', 'Your password expires in 2 days', '8:00 AM', 'It must contain a number, a symbol and a soul.', 'Your last password was rejected for being “sad”.', 'Ian, IT Help Desk'),
    M('it', 'Ticket 4471: “computer is slow”', '10:14 AM', 'I have looked into your ticket. The computer is fine. It’s from 1991 and it’s doing its best.', 'Please say something nice to it. I’m closing the ticket.'),
    M('it', 'Cables', '2:47 PM', 'Has anyone been chewing the network cables? This isn’t an accusation. I’m asking everyone.', 'The bite marks are very small and, honestly, quite neat.'),
    M('it', 'Unknown device on the network', '3:33 AM', 'Something called CHEESE_SERVER_01 has joined our network. It’s coming from inside the wall.', 'It has better security than we do. I’ve asked it for advice.'),
    M('it', 'Phishing test results', '9:00 AM', 'I sent a fake email offering free pizza. 100% of staff clicked it. Dave clicked it nine times.', 'Dave then replied asking what toppings.'),
    M('it', 'CHEESE_SERVER_01 wrote back', '4:04 AM', 'It sent me a spreadsheet. No hardcodes. Every reference locked. The balance check was zero.', 'I don’t know who’s in that wall, but I’d hire them.'),

    // Mr. Grubb: the rats, the passageway, the truth
    M('landlord', 'Rent', '6:00 AM', 'Haven’t seen you in the apartment in 3 weeks. Are you alive. Rent is still due.', 'Also there’s a rat. Just the one. Nothing to worry about.', 'Grubb'),
    M('landlord', 'It is not just the one', '6:10 AM', 'I put down a trap. In the morning the trap was gone. In its place was a smaller trap. For me.', 'I’m fine. I’ve lost a slipper.'),
    M('landlord', 'War', '4:45 AM', 'They’ve taken the boiler room. I hold the stairs.', 'If you come home, the password is “cheddar”. If somebody answers “brie”, run.'),
    M('landlord', 'Behind the boiler', '3:15 AM', 'I followed them. There’s a door behind the boiler. It’s not on the plans. I HAVE the plans.', 'There’s a tunnel. It’s carpeted. Nicer carpet than yours, and I put yours in.'),
    M('landlord', 'The tunnel', '2:20 AM', 'Walked forty minutes. It goes under the river and comes out below Wall Street. There are little signs. LITTLE SIGNS.', 'One said “Trading floor, mind your tail”. Tell no one. I told your mother.'),
    M('landlord', 'They have a fund', '1:58 AM', 'They’ve been investing since 1987. Tiny desks. Tiny vests. They own nine percent of this building. Of MY building.', 'One of them shook my hand. Firm grip.'),
    M('landlord', 'It goes higher up', '12:30 AM', 'There’s a portrait at the end of the tunnel. Bald. Angry. Arms crossed. Brass plate says “FOUNDING INVESTOR, V.L.”', 'You know anybody with those initials? Burn this email.'),
    M('landlord', 'Peace', '9:00 AM', 'We’ve signed a treaty. They keep the boiler room. I get quarterly dividends and my slipper back.', 'Best tenants I’ve ever had. Your rent is still due.'),

    // Harold: clown
    M('harold', 'u coming tonight?', '6:45 PM', 'are u coming tonight? jk we know', 'anyway work was insane. did a birthday, kid asked me what my five year plan was. I’m a CLOWN', 'H'),
    M('harold', 'work drama', '11:20 PM', 'my boss says the car only fits fourteen of us now bc of “regulations”. this is how it starts', 'bowling thursday? u can bring the laptop'),
    M('harold', 'got a corporate gig!!', '1:15 PM', 'some bald guy in finance booked me for his office party then yelled at me for an hour for being “unserious”', 'sir I have a horn. best tip I ever got tho. cash. it smelled like cheese'),
    M('harold', 'quick finance q', '2:02 AM', 'if I get paid in balloons is that income. asking for me', 'also come camping saturday. kumar is bringing a disco ball to a forest'),
    M('harold', 'PROMOTED', '4:30 PM', 'SENIOR CLOWN. I get my own nose now. the old one was shared', 'celebrating tonight. ur invited. ur always invited. we set a chair for u and put a calculator on it'),

    // Kumar: dancer
    M('kumar', 'bro. rooftop. now', '9:30 PM', 'harold’s here in full makeup. he came straight from work. nobody has said anything', 'come out for ONE hour. I know u won’t. love u tho'),
    M('kumar', 'my knees', '7:50 AM', 'danced nine hours as a backup crab in a seafood commercial. they said I was “too crab”', 'how can you be too crab. that was the job'),
    M('kumar', 'dinner?', '8:08 PM', 'I found a place that does 2 for 1 on EVERYTHING. we ordered two bills by accident', 'u’d have caught it. we need u. financially and emotionally'),
    M('kumar', 'weirdest gig ever', '3:40 AM', 'booked for a private show. underground. like LITERALLY underground. tiny audience', 'when I say tiny. they were about six inches tall. amazing energy. tipped in gouda'),
    M('kumar', 'WE GOT TICKETS', '12:12 PM', 'harold and me got tickets to the modeling world cup final. we thought it was the other kind of modeling', 'we’re still coming. I’m bringing the disco ball. GO BESTIE'),

    // Brick: the gym
    M('gym', 'WE MISS YOU', '5:00 AM', 'We miss you! Your membership has been active for 14 months. Visits: 1.', 'That visit was to use the bathroom. Still counts bro. Proud of you. BRICK'),
    M('gym', 'workout tip', '4:15 AM', 'TIP: lift heavy thing. then put down. A lot of guys forget part 2.', 'Been holding this one since Tuesday. Typing with my nose. BRICK'),
    M('gym', 'is a spreadsheet a workout', '5:30 AM', 'Do you do sets? How many reps is a column?', 'I told my biceps about your job. Left one gets it. Right one is more of a visual learner. BRICK'),
    M('gym', 'compound interest', '4:44 AM', 'Guy at the gym said compound interest is the strongest force in the universe. I said have you seen my COMPOUND LIFTS.', 'Then we arm wrestled and I cried a little. From winning. BRICK'),
    M('gym', 'somebody stole my protein', '6:06 AM', 'Forty pounds of powder. GONE. Only clue is tiny footprints. Like a mouse but JACKED.', 'Honestly if it’s a mouse I want to train it. BRICK'),
    M('gym', 'found him', '5:15 AM', 'It was a rat. He benches a whole stapler. His name is Kevin. He’s my best client and he never skips legs. He has four.', 'Come meet Kevin. BRICK'),
    M('gym', 'leg day', '5:00 AM', 'You’ve been running a lot of models. Running is cardio. So you’re doing cardio. Math checks out.', 'Flexing for you right now. You can’t see it but you can feel it. BRICK'),

    // Dee: the deliveries
    M('food', 'Your order is 4 minutes away', '1:04 PM', 'One sad desk salad. I put extra croutons in it because of the name on the order, which was “whatever”.', 'Hang in there! Dee'),
    M('food', 'Did you order this?', '7:22 PM', 'I’ve got forty pounds of brie for your apartment. No name. The note says “leave by the small door”.', 'You don’t have a small door. I found the small door. I left it. Dee'),
    M('food', 'Okay, new one', '8:49 PM', 'One live lobster, wearing a tie. Paid in full, tipped 20%, note says “he’s expected”.', 'He was very polite in the car. Dee'),
    M('food', 'Two hundred tiny sandwiches', '12:10 PM', 'Your door again. Crusts off. Each one is about the size of a stamp. The receipt says “board lunch”.', 'Are you running a business for dolls? No judgement. Dee'),
    M('food', 'Soup in an envelope', '9:18 AM', 'This one isn’t from a restaurant. It’s from your mom. It’s leaking.', 'I ate around the envelope. Tell her it’s delicious. Dee'),
    M('food', 'A cake shaped like a balance sheet', '6:40 PM', 'Three tiers: assets, liabilities, equity. It doesn’t balance, it’s leaning quite badly.', 'The icing says “CONGRATULATIONS KEVIN”. Who’s Kevin? Dee'),
    M('food', 'I met them', '11:58 PM', 'The small door opened. There was a rat in a vest. He signed for it. He has nicer handwriting than me.', 'Five stars. Best customer on my route. Sorry. You’re second. Dee'),

    // The calendar
    M('cal', '“Quick sync” moved to 6:00 AM', '11:59 PM', 'Location: your desk, forever.', 'Attendees: you. Optional attendees: sleep (declined).'),
    M('cal', 'Conflict found', '8:00 AM', '“Lunch” overlaps with “Work”. “Lunch” has been removed.', '“Weekend” overlaps with “Work”. You can guess.'),
    M('cal', 'Reminder: birthday', '7:00 AM', 'Today is your birthday. You have 11 meetings about somebody else’s.', 'Dave has added an event: “cake??? in kitchen??? act surprised”.'),

    // Colt: side quests
    { ...M('scout', 'Howdy. Got a job for ya', '6:12 AM', 'Exciting buy-side opportunity! Two-year associate program, 95 hours a week, great culture.', 'Now, I’m paid to rope you into that. But I was raised right, so first let’s work out what it really pays by the hour.', 'Colt Hargrove, Headhunter', 'P.S. It’s only a job title. I’ve never hunted a head.'), quest: 'q_offer' },
    { ...M('scout', 'A tale of two cowpokes', '5:40 AM', 'Knew two fellas. One started saving at 25, one at 35. Same amount every year. Same fund. Same hat.', 'Ride along and I’ll show you what ten years costs.', 'Colt'), quest: 'q_early' },
    { ...M('scout', 'Money lyin’ on the trail', '7:07 AM', 'Your employer matches what you put in your retirement plan. Half the town never picks it up.', 'Let’s see how much you’d be leaving in the dirt.', 'Colt'), quest: 'q_match' },
    { ...M('scout', 'There’s a snake in your wallet', '9:25 PM', 'It’s called a credit card balance. Looks small. Bites every month.', 'I’ll hold the lantern, you build the schedule.', 'Colt'), quest: 'q_card' },
    { ...M('scout', 'Where’d your paycheck go?', '6:50 PM', 'A fella told me he was broke on a good salary. Turned out he’d never once written it down.', 'There’s an old rule: 50, 30, 20. Saddle up.', 'Colt'), quest: 'q_budget' },
    { ...M('scout', 'The quiet thief', '10:10 PM', 'Two funds. Same market, same return. One charges a tenth of a percent, one charges two percent and has nicer carpet.', 'Thirty years later, one of them has robbed you. Let’s catch him.', 'Colt'), quest: 'q_fees' },
    M('scout', 'So about that job', '6:12 AM', 'Told the buy-side folks you said no. They asked why. I sent ’em your hourly rate sheet.', 'Three of their associates quit by lunch. I placed every one. Much obliged.', 'Colt'),
  ];
  const n = {};
  const mails = list.map((m) => ({ id: `${m.who}${(n[m.who] = (n[m.who] || 0) + 1)}`, ...m }));
  mails.find((m) => m.subject.startsWith('Who is Max')).from = 4;
  mails.find((m) => m.subject === 'WE GOT TICKETS').from = 7;
  mails.find((m) => m.subject === 'I’m proud of you').from = 6;
  mails.find((m) => m.subject === 'It goes higher up').from = 5;

  // Short texts that interrupt fights.
  const texts = [
    ['mom', 'Are you eating? You look thin in your LinkedIn photo.'], ['mom', 'Is it dangerous? The spreadsheet?'], ['mom', 'Call me. Nothing is wrong. Why would something be wrong?'],
    ['it', 'Your password expires in 2 days. It must contain a number, a symbol and a soul.'], ['it', 'Please stop hitting F4 so hard. I can hear it down here.'],
    ['landlord', 'Are you alive. Rent is still due.'], ['landlord', 'They’ve learned to use the lift.'], ['landlord', 'If a rat offers you shares, ASK ABOUT VOTING RIGHTS.'],
    ['harold', 'are u coming tonight? jk we know'], ['harold', 'stuck in a tiny car. fourteen guys. someone has elbows'],
    ['kumar', 'harold honked at a cop. send bail. or a spreadsheet'], ['kumar', 'what’s the dance move for “EBITDA”'],
    ['gym', 'ARE YOU FLEXING RIGHT NOW? I AM'], ['gym', 'TIP: drink water. it’s like protein but wetter'], ['gym', 'kevin says hi. kevin is a rat'],
    ['food', 'Your sad desk salad is 4 minutes away. Hang in there!'], ['food', 'There’s a wheel of cheese here addressed to “The Board”. Is that you?'],
    ['scout', 'Exciting buy-side opportunity! 95 hours a week, great culture.'], ['scout', 'Tip from the trail: lock your rates with F4, partner.'],
    ['cal', '“Quick sync” moved to 6:00 AM. Location: your desk, forever.'],
  ].map(([who, text]) => ({ who, text }));

  // ---------- Colt's side quests ----------
  const rep = (k, x) => Array(k).fill(x);
  Object.assign(MC.training.lessons, {
    q_offer: {
      coach: 'scout', title: 'What a job really pays', loot: 'A tin star. It says “DEPUTY OF HOURLY RATES”.',
      learned: ['Compare jobs on take-home pay per hour, not salary', 'Tax takes a bigger slice of a bigger salary', 'Count the hours you’ll really work'],
      rows: [
        { cols: ['Your job now', '“Great culture”'] }, { sec: 'The offers' },
        { k: 'sal', l: 'Salary', f: 'n', v: [95000, 150000] }, { k: 'tax', l: 'Share lost to tax', f: '%', v: [0.28, 0.34] },
        { k: 'hrs', l: 'Hours a week', f: 'n', v: [55, 95] }, { k: 'wks', l: 'Weeks worked a year', f: 'n', v: [48, 50] }, { sec: 'What you really earn' },
        { k: 'take', l: 'Take-home pay', f: 'n', v: rep(2, '?{sal}*(1-{tax})') }, { k: 'tot', l: 'Hours a year', f: 'n', v: rep(2, '?{hrs}*{wks}') },
        { k: 'rate', l: 'Take-home per hour', f: 'px', b: true, v: rep(2, '?{take}/{tot}') }, { cols: ['Value'] }, { sec: 'The raise' },
        { k: 'up', l: 'Change in salary', f: '%', v: ['?{sal@C}/{sal@B}-1'] }, { k: 'real', l: 'Change in pay per hour', f: '%', b: true, v: ['?{rate@C}/{rate@B}-1'] },
      ],
      steps: [
        { say: 'Howdy, partner. Never judge a horse by its saddle, and never judge a job by its salary. Let’s look at the teeth.' },
        { do: 'take', say: 'First, what lands in your pocket: salary × (1 − tax). Build {take@B}, then fill right.' },
        { do: 'tot', say: 'Now the hours you’d give ’em in a year: hours a week × weeks. Trail tip: ask the people who work there, not the advert.' },
        { do: 'rate', say: 'Take-home ÷ hours. That’s the number I’d want stitched on my hat.' },
        { do: 'up real', say: 'Now the raise, two ways: new ÷ old − 1. Do salary first, then pay per hour.' },
        { say: 'Salary way up, pay per hour way down. Trail tip: money can go up while your life gets cheaper. Sometimes a hard job’s still worth it for what you learn. Just know the price.' },
      ],
    },
    q_early: {
      coach: 'scout', title: 'Start early', loot: 'A pocket watch. It’s ten years fast.',
      learned: ['Time matters more than talent', 'Growth earns growth: that’s compounding', 'Starting small today beats starting big later'],
      rows: [
        { cols: ['Starts at 25', 'Starts at 35'] }, { sec: 'Two savers' }, { k: 'save', l: 'Saved every year', f: 'n', v: [3000, 3000] },
        { k: 'yrs', l: 'Years until 65', f: 'n', v: [40, 30] }, { k: 'ret', l: 'Return per year', f: '%', v: [0.07, 0.07] }, { sec: 'At 65' },
        { k: 'put', l: 'Money put in', f: 'n', v: rep(2, '?{save}*{yrs}') }, { k: 'end', l: 'Money at 65', f: 'n', b: true, v: rep(2, '?{save}*((1+{ret})^{yrs}-1)/{ret}') },
        { k: 'gro', l: 'Earned by waiting', f: 'n', v: rep(2, '?{end}-{put}') }, { cols: ['Value'] }, { sec: 'The cost of ten years' },
        { k: 'ext', l: 'Extra money put in', f: 'n', v: ['?{put@B}-{put@C}'] }, { k: 'gap', l: 'Extra money at 65', f: 'n', b: true, v: ['?{end@B}-{end@C}'] },
      ],
      steps: [
        { say: 'Two cowpokes, same savings, same fund. One just got on the horse sooner. The 7% is made up for the exercise. Real markets buck.' },
        { do: 'put', say: 'What each one puts in: saved every year × years.' },
        { do: 'end', say: 'Now a formula worth a tattoo: yearly savings × ((1 + return) ^ years − 1) ÷ return. `={save@B}*((1+{ret@B})^{yrs@B}-1)/{ret@B}`.' },
        { do: 'gro', say: 'Money at 65 minus money put in. That’s what the years did while you slept.' },
        { do: 'ext gap', say: 'Now compare: the extra that went in, then the extra that came out.' },
        { say: 'Ten extra years of small change, and look at that gap. Trail tip: set it to go out on payday by itself. You can’t spend what never hits the saddlebag.' },
      ],
    },
    q_match: {
      coach: 'scout', title: 'The employer match', loot: 'A gold nugget. It was just lying there.',
      learned: ['A match is extra pay', 'Put in at least enough to get all of it', 'Check how long you must stay to keep it'],
      rows: [
        { cols: ['Put in 3%', 'Put in 6%'] }, { sec: 'The deal' }, { k: 'sal', l: 'Salary', f: 'n', v: [95000, 95000] }, { k: 'con', l: 'You put in', f: '%', v: [0.03, 0.06] },
        { k: 'cap', l: 'They match up to', f: '%', v: [0.06, 0.06] }, { k: 'mr', l: 'They add, per $1', f: 'px', v: [0.5, 0.5] }, { sec: 'In dollars' },
        { k: 'you', l: 'Your money', f: 'n', v: rep(2, '?{sal}*{con}') }, { k: 'them', l: 'Their money', f: 'n', b: true, v: rep(2, '?{sal}*MIN({con},{cap})*{mr}') },
        { k: 'left', l: 'Left on the trail', f: 'n', v: rep(2, '?{sal}*{cap}*{mr}-{them}') }, { k: 'ret', l: 'Instant return', f: '%', b: true, v: rep(2, '?{them}/{you}') },
      ],
      steps: [
        { say: 'Some employers add money when you save for retirement. Here it’s 50 cents per dollar, up to 6% of your pay. Every plan’s different, so read yours.' },
        { do: 'you', say: 'Your side: salary × the share you put in.' },
        { do: 'them', say: 'Their side only counts up to the cap, so use MIN: `={sal@B}*MIN({con@B},{cap@B})*{mr@B}`.' },
        { do: 'left', say: 'The most they’d give (salary × cap × rate) minus what they gave. That’s the money lyin’ in the dirt.' },
        { do: 'ret', say: 'Their money ÷ your money. Find me another place that pays that on day one. I’ll wait.' },
        { say: 'Trail tip: ask HR about “vesting”. That’s how long you’ve got to stay before their money’s truly yours. Plenty of folks quit a month too soon.' },
      ],
    },
    q_card: {
      coach: 'scout', title: 'The credit card snake', loot: 'A snakeskin wallet. Empty, but debt free.',
      learned: ['Monthly rate = yearly rate ÷ 12', 'Interest gets paid before your balance does', 'Pay the highest rate first'],
      rows: [
        { cols: ['Value'] }, { sec: 'The card' }, { k: 'bal', l: 'Balance', f: 'n', v: [5000] }, { k: 'apr', l: 'Yearly rate', f: '%', v: [0.24] }, { k: 'pay', l: 'Monthly payment', f: 'n', v: [150] },
        { k: 'mr', l: 'Monthly rate', f: '%', v: ['?{apr}/12'] }, { cols: ['Month 1', 'Month 2', 'Month 3'] }, { sec: 'Three months' },
        { k: 'o', l: 'Owed at start', f: 'n', v: ['?{bal@B}', '?{c<}', '?{c<}'] }, { k: 'i', l: 'Interest', f: 'n', v: rep(3, '?{o}*{mr@B}') }, { k: 'c', l: 'Owed at end', f: 'n', b: true, v: rep(3, '?{o}+{i}-{pay@B}') },
        { cols: ['Value'] }, { sec: 'Where the money went' }, { k: 'paid', l: 'You paid', f: 'n', v: ['?{pay}*3'] }, { k: 'down', l: 'Balance went down by', f: 'n', v: ['?{bal}-{c@D}'] },
        { k: 'sh', l: 'Share eaten by interest', f: '%', b: true, v: ['?1-{down}/{paid}'] },
      ],
      steps: [
        { say: 'Five thousand on a card at 24%. You pay 150 a month and feel responsible. Let’s see where it goes.' },
        { do: 'mr', say: 'Cards charge monthly, so divide the yearly rate by 12.' },
        { do: 'o@B', say: 'Month 1 starts with the balance. Point {o@B} at {bal@B}.' },
        { do: 'i', say: 'Interest: owed at start × the monthly rate. Lock the rate with F4 before you fill right.' },
        { do: 'c', say: 'Owed at end: start + interest − payment. Lock the payment too.' },
        { do: 'o', say: 'Each month starts where the last one ended. Same roll-forward you use on the big boys.' },
        { do: 'paid down sh', say: 'Three payments, then how far the balance really fell. The share eaten is 1 − fell ÷ paid.' },
        { say: 'Two of every three dollars went to the snake. Trail tip: got more than one debt? Pay the minimum on all of ’em and throw the rest at the highest rate. And paying in full each month costs you nothing.' },
      ],
    },
    q_budget: {
      coach: 'scout', title: 'The 50/30/20 trail', loot: 'A ledger book. The first page just says “tacos”.',
      learned: ['50% needs, 30% wants, 20% savings is a starting point', 'Write it down before you judge it', 'Keep 3 to 6 months of needs in easy reach'],
      rows: [
        { cols: ['Value'] }, { sec: 'Each month' }, { k: 'inc', l: 'Take-home pay', f: 'n', v: [5700] }, { k: 'fund', l: 'Rainy-day savings so far', f: 'n', v: [6600] },
        { cols: ['Needs', 'Wants', 'Savings'] }, { sec: 'The plan' }, { k: 'rule', l: 'Rule of thumb', f: '%', v: [0.5, 0.3, 0.2] }, { k: 'act', l: 'What you spent', f: 'n', v: [3300, 1900, 500] },
        { k: 'tgt', l: 'What the rule says', f: 'n', v: rep(3, '?{inc@B}*{rule}') }, { k: 'gap', l: 'Over / (under)', f: 'n', v: rep(3, '?{act}-{tgt}') }, { k: 'sh', l: 'Share of pay', f: '%', b: true, v: rep(3, '?{act}/{inc@B}') },
        { cols: ['Value'] }, { sec: 'Rainy days' }, { k: 'mon', l: 'Months you could last', f: 'r2', b: true, v: ['?{fund}/{act@B}'] }, { k: 'need', l: 'Still to save for 3 months', f: 'n', v: ['?3*{act@B}-{fund}'] },
      ],
      steps: [
        { say: 'A budget ain’t a cage, it’s a map. Half for needs, 30% for wants, 20% for later. In a pricey town your needs may run higher. That’s alright, as long as you know.' },
        { do: 'tgt', say: 'What the rule allows: take-home × the share. Lock the pay cell with F4.' },
        { do: 'gap', say: 'What you spent minus what the rule says. Brackets mean under.' },
        { do: 'sh', say: 'Each one as a share of pay. Lock it again.' },
        { do: 'mon', say: 'If the job vanished tomorrow: savings ÷ monthly needs. It’s runway, same as Brayden’s, only it’s yours.' },
        { do: 'need', say: 'Three months of needs, minus what you’ve got.' },
        { say: 'Trail tip: build the rainy-day fund before anything fancy. It’s what keeps a flat tyre from turning into a credit card snake.' },
      ],
    },
    q_fees: {
      coach: 'scout', title: 'The quiet thief', loot: 'A wanted poster for “Two Percent Pete”.',
      learned: ['Fees compound, just like returns', 'You keep the return after fees', 'Look for the “expense ratio” before you buy'],
      rows: [
        { cols: ['Plain index fund', 'Fancy fund'] }, { sec: 'Same market' }, { k: 'in', l: 'Money put in once', f: 'n', v: [10000, 10000] }, { k: 'ret', l: 'Market return per year', f: '%', v: [0.07, 0.07] },
        { k: 'fee', l: 'Fee per year', f: '%', v: [0.001, 0.02] }, { k: 'yrs', l: 'Years', f: 'n', v: [30, 30] }, { sec: 'Thirty years on' },
        { k: 'net', l: 'Return after fees', f: '%', v: rep(2, '?{ret}-{fee}') }, { k: 'end', l: 'What you have', f: 'n', b: true, v: rep(2, '?{in}*(1+{net})^{yrs}') },
        { k: 'free', l: 'With no fees at all', f: 'n', v: rep(2, '?{in}*(1+{ret})^{yrs}') }, { k: 'lost', l: 'Taken by fees', f: 'n', v: rep(2, '?{free}-{end}') }, { k: 'sh', l: 'Share of your money taken', f: '%', b: true, v: rep(2, '?{lost}/{free}') },
      ],
      steps: [
        { say: 'Two percent sounds like a tip. It ain’t a tip. It’s two percent of everything you own, every year.' },
        { do: 'net', say: 'What you keep each year: market return minus the fee.' },
        { do: 'end', say: 'Grow it: money in × (1 + return after fees) ^ years.' },
        { do: 'free', say: 'Same again with no fee, so we can see what got taken.' },
        { do: 'lost sh', say: 'The gap, then the gap as a share of the fee-free pile.' },
        { say: 'Near half of it, gone, and nobody drew a pistol. Trail tip: a pricey fund has to beat the market by its whole fee just to tie. Most don’t manage it for thirty years.' },
      ],
    },
  });

  MC.inbox = { people, mails, texts };
})(typeof globalThis !== 'undefined' ? globalThis : window);
