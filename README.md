# Huat Ah!

A Singapore property-trading board game for the phone. Climb the ladder from BTO flats to resale, condos and landed property, collect rent, survive Kopi Talk and market news, and finish richest.

Play online: https://zackontherun.github.io/HuatAh/

Or open `index.html` (the whole game is one self-contained file).

Build from source: `node build.js` bundles `src/` into `dist/index.html`. Tests: `node --test test/*.test.js` (needs `npm install` for happy-dom).

### Steady rent

Tick **Steady rent** in Custom Game for a 10- or 25-round game. Leave it off for the original rules. In-progress games keep the rules they started with.

Each round ends with a bank payment to every player for their unmortgaged homes. The payment is based on list price, rounded to the nearest $10k per home. A single property earns 1%, a complete set earns 2%, one to four storeys earn 3–6%, and a tower earns 8%. Buildings of three storeys or more charge about 35% less landing rent. News and Huat Hour (the last 3 rounds) affect landing rent only.

## What's new in 1.10

Jackpot and 4D rebalanced. In simulated four-player games, luck money used to change the winner in about 1 in 3. Now it is about 1 in 7.

- **Free spins:** you no longer bet. You start with one spin, get another at every Payday and can hold 3. Three oranges pay $500k, three ang baos $1M, three durians $1.5M, and three kopi give a Rent Shield.
- **A smaller, steadier pot:** it starts at $2M, grows every round and with every miss, and stops at $5M. GST and ERP no longer feed it. 8 8 8 pays on the spot.
- **Go big or go home:** doubling is 6 in 10, then 5 in 10, then 4 in 10, up to $4M. Ten lanterns show the odds.
- **Huat Hour:** 8 8 8 is twice as likely, and whoever is last gets a bonus spin.
- **4D Big and Small:** a ticket is $100k. Big checks all three winning numbers (2 digits pay $500k, 3 pay $1.5M, 4 pay $8M). Small checks only the 1st prize (2 digits pay $1.5M, 3 pay $4M, 4 pay $10M).
- Online: everyone in a room needs version 1.10.0.

### What's new in 1.9

- **Jackpot machine:** you start with one spin and get another at every Payday. Bet $500k, $1M or $2M. Three oranges pay 2x, three ang baos 3x, three durians 5x, and 8 8 8 wins the whole pot. Half of every losing bet, plus GST and ERP, grows the pot.
- **Go big or go home:** after a win, keep the money or take an even chance to double it, up to 3 times.
- **4D:** pick a number for $200k. Three winning numbers come out every 3 rounds and once more when the game ends. 2 digits in the right place pay $1M, 3 pay $5M, all 4 pay $20M.
- **A new look from the first tap:** the night city shows on the home screen on every phone, and the board opens under a blue sky.
- Turn jackpot and 4D off under More options in a custom game. Saved games from before 1.9 play on without them.
- Online: everyone in a room needs version 1.9.0.

### What's new in 1.8

- **Danger rolls:** when a big rent is in reach, the squares that would hurt light up red and the game shows your odds. The board dims, the camera moves in and the last three steps slow down. A miss gets a HENG AH!, a hit gets a WALAO!
- **A city that grows:** every home stands in the middle of the board in its owner's colour, and storeys rise as they are built. Night falls for Huat Hour.
- **Huat Hour:** landing rent is doubled in the last 3 rounds, not only the last one.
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
- **Pick 1 of 2 rolls:** once every lap, roll twice and choose where to land. It comes back each time you pass Payday.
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
