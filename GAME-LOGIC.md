# Game logic

The rules of Rando Cyclist Simulator. All numbers live in `shared/game.ts`, which the browser
and the API both run, so this document and that file should always say the same thing.

## The idea

The rider has to come back and eat about once an hour, on every bike and at every stage of the
game. Progress never changes how often you eat. It only changes how fast the bike goes.

## Energy

- The energy bar is a tank that holds **one hour** of riding.
- One bite adds **20 minutes**, so three bites fill an empty tank. Bites beyond full do nothing.
- While there is anything in the tank the bike rides at the top speed of the food last eaten.
  The speed does not fade as the tank empties.
- With an empty tank the bike rolls at **10 km/h**.
- The tank drains in real time, also while the game is closed. Come back after an hour or more
  and you have been rolling at 10 km/h since it ran out.

## Food

There are ten foods, in this order:

1. 💧 Water
2. 🍌 Banana
3. 🍬 Candy
4. 🥔 Crisps
5. 🥥 Bounty
6. 🥜 Snickers
7. 🍫 Tupla
8. 🥛 Vanilla custard
9. 🍕 Pizza
10. 🟢 Green jelly ball

- **Only one food is on offer at a time:** the best one unlocked on the current bike. When the next
  food unlocks it replaces the previous one.
- Each food has a **top speed** on each bike (table below). That is all a food is: there are no
  watts or other numbers.
- A newly unlocked food does nothing until you eat it. The **first bite** of a new food switches
  you to its speed and fills the tank.
- Foods unlock by **kilometres ridden on the current bike**. Riding hungry (10 km/h) therefore
  unlocks things more slowly than riding fed.

## Night and the light

- It is **dark from 21:00 to 06:00** by the rider's own clock.
- Riding in the dark **without the front light, the speed is capped at 10 km/h**, whatever the food
  and even with an energy drink. The tank drains as usual.
- The light is switched with the Light button, the L key, or by clicking the lamp on the handlebar.
  It can be switched on at any time of day.
- **At 08:00 every morning the light switches itself off.** So it has to be switched on again for
  each night, and a rider who forgets rides that night at 10 km/h, also while the game is closed.
- While it is dark and the light is off, a warning shows under the speed and the Light button pulses.
- New rides, and rides from before this rule, start with the light off.

## Bikes

| | Bike | Speed range |
| --- | --- | --- |
| 1 | 🚲 Helekama Polkuri (steel hybrid) | 15–20 km/h |
| 2 | 🚴 Kynion Grvel (lightweight randonneur) | 20–28 km/h |
| 3 | 🚀 Superfast Carbon (carbon race bike) | 28–40 km/h |

- A new bike is offered once you have ridden enough kilometres on the current one: **3,000 km** on
  the steel hybrid, **9,000 km** on the randonneur. By then all ten foods are unlocked.
- The upgrade is a button; nothing happens until you press it.
- On a new bike the **food ladder starts over** from Water, with a full tank, and the bike's
  kilometre counter starts at zero.
- A new bike on Water is exactly as fast as the old bike on Green jelly ball. The bike itself gives no
  speed; it gives a new, faster ladder.
- After the last food on the carbon bike there is nothing more to unlock. The ride goes on at
  40 km/h for as long as you keep eating.

## Top speed by food, km/h

The steps grow: the last step on each bike is three times the first, so the long waits late in a
bike are rewarded with bigger leaps.

| Food | Steel hybrid | Randonneur | Carbon |
| --- | --- | --- | --- |
| 1 Water | 15.0 | 20.0 | 28.0 |
| 2 Banana | 15.3 | 20.4 | 28.7 |
| 3 Candy | 15.6 | 21.0 | 29.5 |
| 4 Crisps | 16.0 | 21.7 | 30.5 |
| 5 Bounty | 16.5 | 22.4 | 31.7 |
| 6 Snickers | 17.1 | 23.3 | 33.0 |
| 7 Tupla | 17.7 | 24.3 | 34.5 |
| 8 Vanilla custard | 18.4 | 25.4 | 36.2 |
| 9 Pizza | 19.2 | 26.7 | 38.0 |
| 10 Green jelly ball | 20.0 | 28.0 | 40.0 |

Formula: step *k* (1 to 9) has weight 1 + (k − 1) / 4, and the bike's range is shared out in
proportion to the weights, rounded to 0.1 km/h.

## Unlock distances, km on the current bike

| Unlocks | Steel hybrid | Randonneur | Carbon |
| --- | --- | --- | --- |
| Banana | 15 | 20 | 30 |
| Candy | 40 | 60 | 85 |
| Crisps | 80 | 125 | 200 |
| Bounty | 150 | 250 | 450 |
| Snickers | 250 | 500 | 950 |
| Tupla | 450 | 900 | 2,000 |
| Vanilla custard | 750 | 1,750 | 4,200 |
| Pizza | 1,200 | 3,300 | 8,800 |
| Green jelly ball | 2,000 | 6,250 | 18,500 |
| **Next bike** | **3,000** | **9,000** | none |

How the distances were chosen: the first unlock on every bike is one hour of fed riding, and each
following wait is longer than the one before by a factor of about 1.6 on the steel hybrid, 1.8 on
the randonneur and 2 on the carbon bike. The results are rounded to tidy numbers.

What that means in fed riding time:

| | Steel hybrid | Randonneur | Carbon |
| --- | --- | --- | --- |
| First unlock | 1 h | 1 h | 1 h |
| Wait for the last food | 42 h | 4.6 days | 10.6 days |
| All ten foods | 4.6 days | 10.3 days | 21.2 days |
| From the last food to the next bike | 2.1 days | 4.1 days | none |

A rider who never misses a meal finishes the carbon bike's ladder after about **42 days** and
**30,500 km**. Anyone who sleeps will take roughly two months.

## Scenery

The road starts in the forest. More environments open up as the **total distance** of the ride
grows, and once open the road wanders through them at random. A newly reached environment is
announced and comes up a few hundred metres ahead.

| Environment | Opens at |
| --- | --- |
| Forest | start |
| Lake | 5 km |
| Farm fields | 20 km |
| Grass field | 50 km |
| Suburb | 120 km |
| City | 300 km |
| Industrial area | 500 km |
| Bridge | 700 km |
| Swamp | 1,000 km |
| Desert | 1,500 km |
| Snowy forest | 3,000 km |
| Mountain ridge | 6,000 km |
| Wasteland | 9,000 km |
| The Moon | 14,000 km |
| Airport | 20,000 km |

The airport is the last thing to open: the road runs between the terminal and the runway, and
airliners come in to land right over the rider's head.

**Finnish flags** fly in the yards of houses and cottages: at every lakeside cottage and farm
cottage, and in about one suburban front garden in seven.

Total distance carries over from bike to bike, so a new bike keeps its scenery. Scenery is only for show: it changes nothing about speed or energy.

## Weather

Sun, part cloud, cloud, fog and rain come and go at random everywhere. Two things are tied to place:

- **Snowstorm**: only in the snowy forest. Riding into it there is a 40% chance of one; it never
  follows the rider out. Snow blows level into the rider's face and visibility drops.
- **Thunderstorm**: with rain (60%) or heavy cloud (35%) a thundercloud sits on the horizon, with
  flashes, bolts and late thunder.

Weather is for show, like the scenery: a headwind does not slow the bike.

## Rare sights

Every couple of minutes (90 to 240 seconds) something turns up along the road. What it is depends on
where the road is. The weight is the chance relative to the others on offer in that place; the
list lives in `src/scene/perks.ts`.

| Sight | Where | Weight |
| --- | --- | --- |
| Rats on the road | Wasteland | 6 |
| Dog, cat, airplane, camping cyclists | Most places | 2.5–4 |
| Campervan, motorcycle | Most roads | 4 |
| Climbers on a summit with the Finnish flag | Mountain ridge | 4 |
| Tractor ploughing, with gulls | Farm fields | 3.5 |
| Swimmers | Lake | 3.5 |
| Tractor with a hay trailer on the road | Fields, grass, forest, lake | 3 |
| Campfire with friends and a guitar | Forest, lake, snow | 3 |
| Treehouse | Forest | 3 |
| Forest machine felling trees | Forest, snow | 2.5 |
| Wolf pack crossing | Forest, snow, ridge | 2.5 |
| Helicopter | Anywhere on Earth | 2.5 |
| Bear rearing up | Forest, snow | 2 |
| Container ship | Lake, bridge | 2 |
| Tornado | Desert, wasteland | 1.5 |
| Forest techno party | Forest | 1.5 |
| Massive robot crossing the road | Industrial area | 1.5 |
| Shark fin | Lake | 1.2 |
| Avalanche | Mountain ridge | 1.2 |
| Giant monster wading through town | City | 1.2 |
| Tank | Wasteland | 1 |
| Whale breaching | Lake, bridge | 0.8 |
| Knights fighting | Grass, fields, forest, ridge | 0.8 |
| Distant missile strike | Wasteland | 0.8 |
| Distant rocket launch | The Moon, industrial area | 0.8 |
| UFO (takes a cow over the fields) | Anywhere on Earth | 0.7 |
| Dragon | Open country | 0.6 |
| Fighter jets dogfighting | Most places | 0.6 |

Sixty more, in `src/scene/perks2.ts` (places are given by their code names):

| Sight | Where | Weight |
| --- | --- | --- |
| Rainbow | Anywhere on Earth | 14 |
| Reindeer herd on the road | snow | 4 |
| Frog choir | swamp | 4 |
| Marshaller and follow-me car | airport | 4 |
| Sheep crossing with a sheepdog | meadow, field, ridge | 3.5 |
| Mountain goats | ridge | 3.5 |
| Old man on a moped | forest, lake, field, meadow, suburb, snow, swamp | 3 |
| Lakeside sauna | lake | 3 |
| Kicksled and ice fishing | snow | 3 |
| Doughnut and coffee kiosk | forest, lake, field, meadow, suburb, snow | 3 |
| Scarecrow that watches you | field | 3 |
| Camel caravan | desert | 3 |
| Fisherman in a rowing boat | lake, swamp | 3 |
| Will-o'-the-wisps | swamp, forest | 3 |
| Crocodile | swamp | 3 |
| Wandering trader | wasteland | 3 |
| Horse and rider | field, meadow, forest, lake, desert | 3 |
| Kite flyers | meadow, field, lake | 3 |
| Sailing boats | lake, bridge | 3 |
| Fireworks | city, suburb, lake, bridge, meadow | 3 |
| Street musician | city, suburb | 3 |
| Vultures over a skeleton | desert, wasteland | 3 |
| Cable car | ridge | 3 |
| Snowmobile | snow | 3 |
| Aliens playing football | moon | 3 |
| Moon buggy race | moon | 3 |
| Survivors round a fire | wasteland | 3 |
| Bungee jumper | bridge | 3 |
| Hot air balloons | field, meadow, lake, desert, ridge | 2.5 |
| Northern lights | snow, ridge, forest, lake | 2.5 |
| Paragliders | ridge, lake, meadow | 2.5 |
| Racing peloton | Most roads | 2.5 |
| Ice cream van | suburb, city, lake, meadow | 2.5 |
| Combine harvester convoy | field | 2.5 |
| Marathon runners | suburb, city, forest, lake, meadow | 2.5 |
| Freight train | field, meadow, desert, industrial, snow, swamp | 2.5 |
| Water skier | lake | 2.5 |
| Mirage oasis | desert | 2.5 |
| Eagle with a fish | ridge, lake, bridge | 2.5 |
| Two-headed cow | wasteland | 2.5 |
| Shooting stars | Anywhere on Earth | 2 |
| Skydivers landing | field, meadow, airport, desert | 2 |
| Monolith | moon | 2 |
| Marching band | suburb, city, meadow | 2 |
| Ambulance with siren | forest, lake, field, meadow, desert, suburb, city, snow, industrial, swamp, airport | 2 |
| Wrecking ball | industrial, wasteland | 2 |
| Ostrich racing you | desert | 2 |
| Mariachi trio | desert | 2 |
| Zeppelin | city, suburb, industrial, lake, field | 1.5 |
| Wedding party | suburb, meadow, field | 1.5 |
| Troll under the bridge | bridge | 1.5 |
| Police chase | suburb, city, industrial, desert, field, forest | 1.2 |
| Rally car | forest, snow, desert, swamp | 1.2 |
| Hitchhiking alien | desert, wasteland | 1.2 |
| Santa's sleigh | snow | 0.7 |
| Bigfoot | forest, snow | 0.5 |
| Lake monster | lake, bridge | 0.5 |
| Yeti | snow, ridge | 0.5 |
| Hut on chicken legs | swamp, forest | 0.5 |
| Solar eclipse | Anywhere on Earth | 0.25 |

And sixty-one more, in `src/scene/perks3.ts`:

| Sight | Where | Weight |
| --- | --- | --- |
| Lightning strikes a tree | forest, meadow, field, swamp | 5 |
| Midsummer bonfire | lake | 4 |
| Owl gliding through the beam | forest, snow, swamp, field, meadow | 4 |
| Bats around the bike light | Anywhere on Earth | 4 |
| Snowplough throwing snow | snow | 3.5 |
| Hedgehog family crossing | forest, suburb, meadow, field | 3.5 |
| Kid on a tiny bike racing you | suburb | 3.5 |
| Cranes flying in a V | field, meadow, lake, swamp, forest | 3 |
| Tumbleweeds, or a runaway shopping trolley | desert, wasteland, city, suburb, industrial | 3 |
| Mushroom pickers | forest, swamp | 3 |
| Berry seller | forest, lake, field, meadow, suburb | 3 |
| Swans, one of them hissing | lake | 3 |
| Cows that all turn to look | field, meadow | 3 |
| Butterflies around the handlebars | forest, lake, field, meadow | 3 |
| Window cleaners on a gondola | city | 3 |
| Escaped robot lawnmower | suburb | 3 |
| Alphorn player on a ledge | ridge | 3 |
| Baggage carts losing suitcases | airport | 3 |
| Double rainbow with a pot of gold | forest, lake, field, meadow | 2.5 |
| Vintage car rally | forest, lake, field, meadow, suburb, desert, ridge | 2.5 |
| Arguing tandem riders | forest, lake, field, meadow, suburb, desert, snow | 2.5 |
| Smug recumbent rider | forest, lake, field, meadow, suburb, desert, city | 2.5 |
| School bus full of waving kids | forest, field, meadow, suburb, city, lake | 2.5 |
| Timber lorry losing a log | forest, snow, field, industrial | 2.5 |
| Tour bus of photographing tourists | lake, ridge, city, desert, forest, bridge | 2.5 |
| Brevet control with soup | forest, lake, field, meadow, suburb, snow | 2.5 |
| Photographer in the ditch | forest, lake, field, meadow, ridge, desert, snow, bridge | 2.5 |
| Maypole dance | meadow, field | 2.5 |
| Landscape painter | lake, meadow, field, ridge, forest, bridge | 2.5 |
| Sleeper in a hammock | forest, lake, meadow, swamp | 2.5 |
| Lumberjacks racing a saw | forest, snow | 2.5 |
| Beaver felling a tree | lake, swamp | 2.5 |
| Stork nest on a pole | field, meadow, suburb, swamp | 2.5 |
| Flash mob | city, suburb | 2.5 |
| Drawbridge opening for a boat | bridge | 2.5 |
| Old prospector with a donkey | desert | 2.5 |
| St Bernard trotting alongside | ridge, snow | 2.5 |
| Snow castle with lanterns | snow | 2.5 |
| Vending machine that still works | wasteland | 2.5 |
| Astronaut playing golf | moon | 2.5 |
| Plane towing a banner | Anywhere on Earth | 2 |
| Juggling unicyclist | suburb, city, meadow, field, lake | 2 |
| Road painter with a wobbly line | forest, field, meadow, suburb, desert, industrial | 2 |
| Elk swimming across the lake | lake | 2 |
| Wingsuit flyer | bridge, ridge | 2 |
| Land yacht on the flats | desert | 2 |
| Ski jumper over the road | snow | 2 |
| Balloon race with a flying coffee cup | field, meadow, lake, suburb | 1.5 |
| Huge harvest moon | Anywhere on Earth | 1.5 |
| Waterspout | lake, bridge | 1.5 |
| Sandstorm rolling in | desert | 1.5 |
| Tree hung with old bikes | forest, lake, field, meadow | 1.5 |
| Crane lifting a house over the road | industrial, suburb, city | 1.5 |
| Giant sunflower that follows you | wasteland | 1.5 |
| Skywriter drawing a heart | Anywhere on Earth | 1.2 |
| Chimney demolition | industrial | 1.2 |
| Comet | Anywhere | 1 |
| Lynx watching from a rock | forest, snow, ridge | 1 |
| Ghost on a penny-farthing | swamp, forest | 0.8 |
| Giant inflatable duck | city | 0.7 |
| Space shuttle piggybacking on a jumbo | airport | 0.5 |

Some need the right moment as well as the right place: northern lights, shooting stars, fireworks
and will-o'-the-wisps only come at night, a solar eclipse only by day in dry weather, and a rainbow
only in the minutes after rain has stopped (which is why its weight is so high). Of the newest
batch, the comet, the harvest moon, the owl, the bats, the midsummer bonfire and the ghost on a
penny-farthing wait for night; hedgehogs come out at dusk or in the rain; lightning only strikes
a tree while it is raining; and the skywriter, the banner plane, the butterflies and a few others
keep to daylight.

The Moon has its own few sights (rocket launch, monolith, aliens playing football, a buggy race)
and nothing from Earth. Sights change nothing about speed or energy.

## What each bike looks like

| Bike | Cockpit | Hands | Cycling computer |
| --- | --- | --- | --- |
| Steel hybrid | Flat bar with leather grips, bell, wicker basket | Bare, blue sleeves | Small black-and-white screen: speed only |
| Lightweight randonneur | Drop bar, clip-on aero bars, roll bag | Gloves, blue sleeves | Colour screen: speed and distance |
| Carbon bike | One-piece carbon bar, carbon aero bars, deep rim, slim bag | Gloves, a sports watch and a black jersey | Colour screen: speed, distance, power, cadence and a map |

The bottom of the screen holds the buttons: Light in the left corner, the shutter in the right, and
in the middle the big Eat button with a smaller Bike card on its left and a Next card (the next food
or bike to earn) on its right. The bar showing how far the next one is sits in the energy box, under
the energy bar.

Pressing the Bike card opens the **bike dialog**: a turning 3D model of each of
the three bikes (drag to turn it), its story and its top speed. The bikes are laid out on a **timeline** of
kilometres (0–3,000, 3,000–12,000, 12,000 +) with a marker where the rider is; pressing a stretch
shows that bike. The stretches are drawn on a square-root scale so the first one stays readable.
Things on the handlebar work when clicked or tapped: the Polkuri's **bell** rings, and the **front
light** switches on and off (the same switch as the light button and the L key).

Foods, the energy drink and the bikes are shown with small pictures of their 3D models instead of
emoji; locked foods and bikes show a padlock. Reaching a new bike shows one full-screen
celebration, and its "Let's ride!" button (or Space, or a tap) puts the rider on the bike: there is
no separate dialog and no way to stay on the old one.

Each bike has a story, told in the dialog:

- **Helekama Polkuri:** your dad bought it in the 80s and never really rode it, then gave it to
  you. Every part is original. Reliable, but you really hope it lasts.
- **Kynion Grvel:** a year of bonuses went into it. Light aluminium, upgraded by you to a trendy
  1x12 setup over a few nights, a lot of YouTube tutorials and some beer.
- **Superfast Carbon:** bought with the family holiday budget. Your kids don't have toys, but you
  do. Ultralight, fast carbon. You can't lose with this one.

Pressing the Next card opens the **food dialog**: the ten foods with their speed on
the current bike, which are earned, which is on the menu, how far the next one is, a progress bar, and a turning
model of whichever food is picked.

Power and cadence on the carbon bike's computer are for show. They are worked out from the speed
and play no part in the rules.

## Camera

Press **C** or the round shutter button in the bottom right corner to take a photo. The left hand whips out a camera, and the picture is
the view as it was at that moment: the scene and the bike, without the HUD, with
`rando.kampiapina.com` in the bottom left corner. The latest photo sits just above the
shutter button, where it can be saved as a JPEG or put away. Photos stay in the browser; nothing is
uploaded.

## Looking around

Hold the **left** or **right arrow key** to look to that side, or drag sideways on the scene (on a
phone, swipe and hold): drag right to see what is on the left, as if turning the view by hand.
Letting go looks ahead again. It changes nothing about the ride; it is there for the sights that
pass beside the road.

## Energy drink

- Once per day (the day changes at midnight UTC) an energy drink appears.
- It appears at a random moment **1 to 30 minutes after the game is opened**. If the game is closed
  before the drink has appeared, the wait starts again on the next visit that day.
- It plays a sound and stays on offer for **5 minutes**. Not grabbed in time, it is gone until the
  next day.
- Grabbing it gives **1.5× speed for one hour**. The boost multiplies whatever speed the rider has,
  including the 10 km/h of an empty tank, and keeps running while the game is closed. It does not
  touch the tank.
- The timer keeps running while the game is in a background tab, so the sound can call you back.
  A game counts as open while it is heard from at least every 2.5 minutes.

## Top list

- The top list ranks riders by their **longest ride**: total kilometres over all bikes.
- A **Top 10 panel** sits in the top right corner all the time; the Top list button hides and
  shows it (it starts hidden on a phone). Every line has its position in front of the name. The
  player is always on it: in place when in the top ten, otherwise on an extra line at the bottom
  with their own position.
- **For now the panel shows made-up riders**, not the real list (`src/toppanel.ts`). The real list
  from the server is not shown anywhere at the moment.
- There is no restart button in the game. The server still has a restart action (back to 0 km on
  the Helekama Polkuri with Water, longest ride kept), but nothing in the HUD calls it.

## Usage statistics

Every visit to the game is one row in the `play_sessions` table: `id` (random, made by the browser
for that visit), `user_id` (empty for a guest), `started_at` and `ended_at` (server clock, ms).

- The game reports in when it opens, once a minute while it is on screen, and when the tab is hidden
  or closed. The first report sets the start; each one moves the end.
- A tab left in the background does not report, so it does not count as playing. Coming back after
  more than 30 minutes starts a new visit.
- If the last report is lost (crash, no network), the end is at most a minute early.
- Nothing else is stored: no IP address, browser or device.

## Who decides

- For a signed-in rider the server runs these rules and has the last word. The browser sends only
  what the rider did (ate, upgraded, grabbed the drink, switched the light) plus a heartbeat every 20
  seconds; it never sends a distance, a speed or a tank level. The server works the ride out from
  the time that has passed, and it picks the moment the energy drink appears.
- The one thing taken from the browser is the rider's **time zone**, sent with every request, so
  that night falls by their own clock. It is kept within the range of real time zones.
- A guest's ride lives in the browser only, with the same rules. A new account may bring along up
  to 25 km of guest distance.
