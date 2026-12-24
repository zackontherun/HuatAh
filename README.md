# Huat Ah!

A Singapore property-trading board game for the phone. Climb the ladder from BTO flats to resale, condos and landed property, collect rent, survive Kopi Talk and market news, and finish richest.

Play online: https://zackontherun.github.io/HuatAh/

The 3D city needs `three.min.js` next to `index.html`. Without it, or on a phone that can't draw 3D, the game falls back to the flat board.

Build from source: `node build.js` bundles `src/` into `dist/` (`index.html`, `three.min.js` and `version.json`). Tests: `node --test test/*.test.js` (needs `npm install` for happy-dom).

### Steady rent

Tick **Steady rent** in Custom Game for a 10- or 25-round game. Leave it off for the original rules. In-progress games keep the rules they started with.

Each round ends with a bank payment to every player for their unmortgaged homes. The payment is based on list price, rounded to the nearest $10k per home. A single property earns 1%, a complete set earns 2%, one to four storeys earn 3–6%, and a tower earns 8%. Buildings of three storeys or more charge about 35% less landing rent. News and Huat Hour (the last 3 rounds, 1.5x) affect landing rent only.

## What's new in 3.2

- **Void Deck Dash, closer up:** bigger characters, clear lanes, rivals always near you, and a proper estate behind them.
- **Faces to the camera** in every big moment, on the winner's stage and when a tower goes up.
- **Money lines that add up:** recaps name every cost, the 4D draw explains itself, and the jackpot shows what 8 8 8 pays.
- **Smoother camera** through the corners, and opponents take their turns one at a time (3.1.1).

## What's new in 3.1

- **The uwu bird.** The Asian koel opens every game at first light and calls when you take too long on your turn. Its call is synthesised in the game, following the pitch and timing on public sound charts of wild koels in Singapore. You can switch the alarm off in the menu. Keep tapping the bird and see what happens.
- **A fairer start.** Bots no longer finish a set by trading with each other before round 4, and from then on you can match the price and take the place yourself.
- **Honest recaps.** Every line says who paid whom, with the change in cash.
- **Much lighter on phones.** The city adjusts its detail to keep running smoothly.
- **Big moments, better framed,** street-level bot turns, buildings that grow with your sets, crisp nights, and a flight over your own streets before the results.
- **New to earn:** army, lion dance and kopitiam uncle outfits, with real pictures in the Collection.

## What's new in 3.0

- **The board is a 3D city now.** Every buy, storey and tower goes up in front of you, from morning light to a neon night.
- **Who owns what, at a glance.** Owned places turn the owner's full colour with one big rent number. The new Board view reads the right way up, with each owner's face on their places. Tap a player to light up only theirs.
- **Mini games.** Void Deck Dash, Chope! and Lo Hei: everybody plays at once, three times per game, for small cash prizes. Also playable from the home screen, and you can switch them off.
- **Less waiting.** Bots take their turns together in a quick recap. Knocked out? Skip straight to the results.
- **Things to earn by playing:** cities, dice and outfits, a seven-day stamp card for the daily challenge, and personal records.
- **Family mode:** no jackpot and no 4D.
- **Online:** drop out and you can rejoin your own seat.

## What's new in 2.3.1

- Who's playing: when a game starts, a sheet shows every player's character and its power.
- Fairer seats: later seats start with $250k more each, since going first was an edge (the first seat won 29% of bot games, now about 25%).
- Rent Shield covers up to $1.5M of one rent bill, not the whole bill.
- Line Master's MRT lines collect 30% more rent; Chope Master pays 15% less at auctions.
- Landscape phones: the news line no longer runs into the turn message.

## What's new in 2.3

- **Pick 1 of 2 rolls is gone.** Dice decide where you land; buying, building, trading and bidding decide the rest. Owned places now get landed on as often as chance says (it was about 11% less, because bots used the pick to dodge rent).
- **COE bidding war prize:** $1M extra at each of your next 2 Paydays.
- **Jackpot machine:** three kopi give your bet back. A spin pays back about 95% for a player in the middle, 79% for the leader and 112% for the player in last.
- In bot tests, a careful player beats three careless ones about 60% of the time in a 15-round game and 72% in 25 rounds (a fair share is 25%).

## What's new in 2.2

- Player cards show cash first, worth smaller. The jackpot sign sits beside Round. Haggle on a bot's deal once. Dice no longer re-spin; sound comes back after switching apps; error reports name where it broke.

## What's new in 2.1

- **The scoreboard shows worth**, the number players are ranked by, instead of cash. Cash still shows beside it when it falls under $1M.
- **Jackpot and 4D open at your first Payday**, so the first turn only asks you to roll. Your starting spin waits for you.
- **Huat Hour is calmer:** landing rent in the last 3 rounds is 1.5x (was 2x). In bot games, a player leading by $5M or more going into Huat Hour now wins 89% of the time (was 83%), while close races stay open.
- A rare crash when money floated up after leaving a game is fixed.
- Online: everyone in a room needs version 2.1.0.

## What's new in 2.0

- **A fairer jackpot machine.** Bets are $200k, $400k or $800k. Three durians pay 3x, ang baos 2x, oranges 1.5x, and three kopi give a free Pick 1 of 2 roll. The machine is kinder to whoever is last and stingier to whoever leads.
- **The pot must drop by $4M.** It starts at $1.5M and drops on a spin somewhere before $4M, so everyone watches it climb. A $800k bet takes all of it, $400k half, $200k a quarter.
- **Go big is one flip**, only on wins up to $2M.
- **4D is now a pool.** Every ticket goes into one pool, and the closest number to the draw takes it. If the bank's number is closer, the pool rolls over to the next draw.
- Why: in 1,500 bot games on 1.9, the jackpot and 4D alone decided the winner in 31% of games, and one player could win over $100M from them. On 2.0 that is 13%, and the most anyone wins from them in a game is about $5M.
- Online: everyone in a room needs version 2.0.0.

## What's new in 1.9

- **Jackpot machine:** you start with one spin and get another at every Payday. Bet $500k, $1M or $2M. Three oranges pay 2x, three ang baos 3x, three durians 5x, and 8 8 8 wins the whole pot. Half of every losing bet, plus GST and ERP, grows the pot.
- **Go big or go home:** after a win, keep the money or take an even chance to double it, up to 3 times.
- **4D:** pick a number for $200k. Three winning numbers come out every 3 rounds and once more when the game ends. 2 digits in the right place pay $1M, 3 pay $5M, all 4 pay $20M.
- **A new look from the first tap:** the night city shows on the home screen on every phone, and the board opens under a blue sky.
- Turn jackpot and 4D off under More options in a custom game. Saved games from before 1.9 play on without them.
- Online: everyone in a room needs version 1.9.0.

### What's new in 1.8

- **Danger rolls:** when a big rent is in reach, the squares that would hurt light up red and the game shows your odds. The board dims, the camera moves in and the last three steps slow down. A miss gets a HENG AH!, a hit gets a WALAO!
- **A city that grows:** every home stands in the middle of the board in its owner's colour, and storeys rise as they are built. Night falls for Huat Hour.
- **Huat Hour:** landing rent goes up in the last 3 rounds, not only the last one.
- **Moment of the Game:** the end screen opens with the biggest hit, escape, deal or comeback, and makes a picture to share.
- **Play now has 3 bots.** COE bidding, sabotage cards and kopitiam rumours unlock after your first finished game.
- **Balance:** a storey costs $1M on condos (was $1.5M) and $1.2M on landed homes (was $2M). En bloc pays 2x (was 3x).
- **Fairer deals:** a deal offer warns you when it completes someone's set.
- Banners no longer cover bid controls, and the bail button shows the price you will pay.
- Player colours changed so they no longer match the district colours.
- Online: everyone in a room needs version 1.8.0.

### What's new in 1.7.7

- Sound on iPad and iPhone recovers by itself. If the sound stops after the screen locks or another app plays audio, the next tap brings it back.

## What's new in 1.7.6
- Online rooms now link through a relay first, the way most online games work, so they work on 4G and any wifi. There are two separate public relays, and the direct phone-to-phone link is kept as a last backup.
- The game checks for a newer version when it opens and offers a one-tap Update, so both phones play the same version.
- If two phones are on different versions, the join screen says so plainly.

## What's new in 1.7.5
- Win tally names and scores are readable on the home screen (they were white on white).
- When joining or hosting online fails, a small line under the message shows the version and which link failed, to help find the cause.
- The host's room shows whether the backup relay is ready.

### What's new in 1.7.4
- Online rooms try a direct, private phone-to-phone link first. If that can't link (common on 4G), the game switches by itself to a free public relay. The lobby shows which one each phone is using. Anyone who knew the room code could read moves sent through the relay, so don't type anything private in names.
- The in-game menu's New game button is now called Main menu, and it asks before leaving.
- Power-up, sabotage, shortcut, taxman and shield messages stay up long enough to read, even at 4x speed.
- Anonymous crash reports: if the game hits an error, it sends a short note (the error and the game phase, nothing about the player) to the stats page, and tries to carry on by itself.
- Bug hunt: a robot player tapped through 12 full games across every mode with no errors or stuck screens.

### What's new in 1.7.3
- Game over has a clear Main menu button (it was labelled Change players).
- The Back to results button no longer stays on screen after you return to the results.
- End-of-game roasts read right for players who went bankrupt ("1 place", not "1 places").

### What's new in 1.7.2
- Every optional popup has a close X, and tapping outside closes it too.
- Required choices (buy, ang bao, not enough cash, lobang, MRT, auction, COE bid, deal offer, Pick 1 of 2) have "Look at the board". It closes to the board, and a button on the action bar brings the choice back.
- Closing How to play still starts the game. The property sheet returns to where you came from.
- Game over can show the board and come back to the results.

### What's new in 1.7

- **New home screen:** four big buttons, Play Now, Play with Friends, Daily Challenge and Custom Game.
- **Standard game is now 15 rounds** (Quick 10 and Long 25 are in Custom Game), so built-up places get landed on.
- **Tenants:** every built place pays a little rent at Payday, so building always pays off.
- **Shared COE bidding war** every 4 rounds: everyone bids in secret, the reveal comes all at once, and the winner gets 3 pick-1-of-2 rolls.
- **MRT breakdown is a choice:** take a Grab for $300k and keep moving, or wait and get $100k compensation.
- **Strike back:** Reverse Uno Lah bounces a sabotage to its sender, and every victim gets half the hit back as revenge money.
- **Proper finale:** drumroll dice in the final round, a live race bar, a wealth count-up and a funny roast for every player, with a Share button.
- **Faster turns:** your turn ends by itself after 4 seconds when there's nothing left to do (switch off in the menu).
- **Fairer characters:** Boba Bubs now gets $150k extra at Payday and Lion Pup buys 5% cheaper.
- Daily and online games now count their finishes separately in the stats.

### What's new in 1.6

- **Play online with friends:** each person on their own phone. One player taps **Play online**, then **Host a room** and shares the 4-letter code (or the invite link). Friends type the code to join. The host can add bots to fill seats, up to 4 players.
- The host's phone runs the game; everyone else's taps go to the host, and every move is sent back to all phones.
- If someone leaves, a bot plays for them. If the host drops, the others can finish the game with bots.
- **Every piece moves at the same speed** now.
- The 3D city uses [three.js](https://threejs.org) (MIT licence, see `three.LICENSE.txt`).
- Online play uses [PeerJS](https://peerjs.com) (MIT licence, see `peerjs.LICENSE.txt`) and its free public service to connect phones.
- When phones can't link directly, online play falls back to [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT licence, see `mqtt.LICENSE.md`) and the free public relay at shiftr.io.

### What's new in 1.5

- **Calmer look:** one neutral board, with colour only for colour sets and owners. Special squares show just their name and picture; tap any square for details.
- **Simpler player cards:** name, cash and number of places. Tap a player for their net worth and power.
- **Slower bot moves**, and a **Watch opponents' moves** switch in the menu to skip their steps.
- **More options** folded away on the start screen.

### What's new in 1.4

- **Auctions:** when someone passes on a place, everyone bids for it (turn off on the start screen).
- **Character powers:** each of the 12 characters has one small power, shown when you pick them.
- **Chaos Mode:** news every 2 rounds, three times the wild events, and a sabotage card for everyone at the start.
- **Daily challenge:** one board a day, 10 rounds against 3 bots, with your best score for the day kept.

## What's new in 1.3

- **Haggle with bots:** when a bot names a price, pay it, offer less, or walk away. Offer less and the bot may take it, or come back with a final middle price.
- **Sabotage cards:** from Payday, Kopi Talk and Ang Bao. Complain to MP (no rent for a round), MRT Breakdown (cancel a roll), Report to IRAS (tax the richest), Call Your Father ($1M bailout) and Mother's Slipper (blocks the next one played on you). Hold up to 2.
- **Faces that react:** characters pop a face when they buy, pay big rent, collect, get sabotaged or someone goes bankrupt.

### What's new in 1.2

- **BTO Ballot start** (on by default): everyone begins with 2 HDB homes in different estates, paid from their starting money, so trading starts in round 1.
- Bots value a set by how many rounds are left, and may ask for a little more instead of a flat no.
- Bot turns run faster; your own turns and big moments stay at normal speed.
- Breaking news is rumoured one round ahead and lasts 3 rounds.
- Kopi Talk lobangs: take a gamble or play safe.
- Rare wild events: en bloc jackpot, Ah Gong's inheritance, circuit breaker, property bubble.
- Big rent payments get a bigger show.
- The GitHub site counts games anonymously with GoatCounter (no cookies, no names). `node tools/metrics.js 2000 1` prints bot-game stats.

### Checking a change

Run `npm install`, then `npm test` to build and test. Copy `dist/index.html` to the root `index.html` for GitHub Pages. Run `node test/balance.js` for 10,000 seeded three-bot games comparing both rulesets. Half the seeds use Kiasu bots and half use Chill bots.
