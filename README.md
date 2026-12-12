# Goy Theft Auto

## Player accounts

Players can keep playing as guests or use **Guest · Account** to create a username and password or sign in with Google. First-time Google players choose a unique game username. Signed-in usernames appear on the scoreboard. The account panel shows lifetime kills, deaths, time played, and connection sessions. These totals come from the server's existing score and connection events; they do not include play from before registration. Match scores still reset with each round.

Set `DATABASE_URL` to a PostgreSQL connection string to enable accounts. On Render, use the database's internal URL in the same workspace and region as the game service. The server creates the `player_accounts` and `player_sessions` tables on startup. Without `DATABASE_URL`, guest play remains available and the account panel explains that accounts are unavailable. Do not commit connection strings or passwords. Sessions expire after 30 days. There is currently no password recovery flow.

To enable Google sign in, create an OAuth **Web application** client in Google Cloud, authorize `https://goy-theft-auto.onrender.com` as a JavaScript origin, and set its public client ID as `GOOGLE_CLIENT_ID` on the game service. This button uses Google's Identity Services JavaScript library and the server verifies each ID token for that client ID. No client secret is needed. Google-only accounts cannot sign in with a password, and existing password accounts are not automatically linked to Google accounts with a similar name.

Render's free PostgreSQL plan expires after 30 days and has no backups. Upgrade or export account data before expiration if players are meant to retain their accounts and stats beyond that period. The in-game [account data notice](public/privacy.html) discloses this limit.

Run `TEST_DATABASE_URL=postgres://... node --test test/player-accounts.mjs` against a disposable PostgreSQL database to exercise registration, password and Google account logic, signed-in WebSocket identity, saved play time, and logout. The Google test uses a simulated verified token; finish setup with a real Google sign-in on the public origin.

### Supply run

Every expedition starts a shared three-case delivery. The amber route on the map points to your next vehicle or stop. One hiker can handle every leg, or a driver and pilot can split the work.

1. Board the trail rover with **E**. Reverse toward **Pine Depot** (P on the map), then release the throttle inside the amber posts. Loading takes one second.
2. Drive the cases to the **trailhead helipad**. Stop alongside the grounded helicopter for one second to transfer the load. Bring the helicopter back to the H first if another pilot parked it elsewhere.
3. Exit the rover with **E** and board the helicopter. Climb with **Space**, steer toward **Ridge Outpost** (D on the map), and descend with **Shift**. Stay landed inside its amber ring for one second to complete the delivery.

Press **R** after completion to start another run. Fly the helicopter back to the H for the next handoff. Another player can take over a released vehicle. A recovered helicopter receives the expedition's cargo again.

### Helicopter bailout

Press **E** in flight to jump out. You start in free fall. Release the climb key if held, then press **Space** to open the parachute. Steer with **WASD** or the **arrow keys**. A deployed chute gives you a safe landing. A hard landing with the chute packed can cost health or trigger a respawn. The empty helicopter carries its momentum, banks and loses height until impact. The wreck stays in the world for six seconds before a replacement returns to the trailhead pad.

Hikers and trail rivals have 100 HP, forestry rovers have 250 HP, and helicopters have 500 HP. Blasters damage people, vehicles and roadside supply barricades. Trees stay intact. A wrecked rover releases its driver and respawns at the trailhead after six seconds.

## Zombie Survival

Open **Field guide** in the lobby or after a run to see the infected lineup and their abilities. The first wave has six ordinary infected. Specialists and uncommon infected join from wave two. Watch for ground warnings, brief grapples and the Brute’s stomp. Holds expire on their own even in solo play.

Select **Zombie Survival · Co-op** in the map menu or share `/?map=brickell&mode=zombies`. Move, jump and shoot from the Harbor Key starting block into the rest of Brickell. The horde follows the squad. Press **Enter** or tap the start button to begin a run, solo or with friends. All players share one score. Each infected is worth 100 points times the wave number. Kills less than three seconds apart chain a combo that raises each kill's points by half, up to triple. Every fifth wave is led by a Brute: larger, slower, six times tougher, twice as hard-hitting, and worth ten kills. Clearing a wave pays 250 points times the wave, doubled when the whole squad is still standing. The squad's best score is kept until the server restarts. Clearing a wave brings fallen teammates back and sends a larger, stronger horde. When the last survivor falls, the final score stays up until someone selects **Play again**.

### Survival shop

Press **I** or tap **Shop** during a run. The squad shares 120 starting scrap and earns more from defeats and wave clears. A normal defeat pays 10 scrap, a Brute pays 50, and a clear pays 40 or 60 if everyone survived. Purchases leave your score intact. The shop stays live during play, with ten seconds between waves to regroup.

Upgrades apply to everyone for the rest of the run, including late arrivals. Guard reduces incoming damage, Recovery starts health regeneration sooner and Salvage boosts earnings. First aid heals standing survivors. Safe passage shields the squad for five seconds, once per wave.

### Barricades

Press **N** or tap **Build** while facing clear, level ground to spend 40 squad scrap on a barricade. Allies pass through it and infected wear it down. Face a damaged panel nearby and use the same control to repair it for 15 scrap. The squad can keep 12 panels up at a time. Placing another retires the oldest.

## Brickell team modes

Choose a mode in the map menu or share its URL with the whole group. Each mode runs its own match. Brickell Avenue and Lantern Point are the two home islands. Harbor Key is neutral. Teams fill automatically up to eight a side. For playtesting, Total Loss starts with one player per side and pauses if a team empties. While alone you can move, shoot and drive in a separate warm-up. Joining opponents return everyone to the competitive round with its property and scores intact. Repo Wars and Moving Day start at five per side and pause if either side falls below five. After a win, players get a fresh round after 15 seconds if both teams still have enough players.

| Mode | Shareable path | How to reach $5 million |
| --- | --- | --- |
| Total Loss | `/?map=brickell&mode=total-loss` | Destroy insured enemy property. Colored cases, glazing, street fixtures, mansion wall sections and insured vehicles contribute to the repair bill. |
| Repo Wars | `/?map=brickell&mode=repo-wars` | Destruction earns half value. Press G beside an enemy case to carry it, or commandeer an enemy pickup, GT or helicopter. Bring it to the gold auction ring on Harbor Key for full value. Stop vehicles inside the ring and land the helicopter. |
| Moving Day | `/?map=brickell&mode=moving-day` | Each team gets 60 seconds to hide its gold case on its home island. Press G to pick it up or put it down. The hidden case is worth $2 million. Other insured property also counts. |

An asset pays once per round, including vehicles that respawn. The roster, damage, possession, deliveries and payouts are verified by the server. The map shows team colors and the auction marker. Enemy gold cases are omitted from the minimap.

Mode definitions, team sizes and the dollar goal live in `public/island-rules.js`. The menu and room router read the same mode registry. The server owns the lifecycle and scoring handlers in `island-match.js`. Run `node test/island-match.mjs` for rule tests and `node test/island-lobby.mjs` for a self-contained multiplayer lobby test.

## Regression checks

Run `npm ci` and `npm test` with Node 24. Every top-level `test/*.mjs` file runs in isolation, including the tests that start a loopback game for multiple players. Add a regression in that directory when fixing a bug.

The production Docker build runs the same suite before it creates a deployable image. GitHub Actions builds it for pull requests and pushes to main, checks the shipped assets over HTTP, and connects two players to the running container.
