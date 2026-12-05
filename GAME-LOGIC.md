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

1. 💧 Vesi
2. 🍌 Banaani
3. 🍬 Karkki
4. 🥔 Sipsit
5. 🥥 Bounty
6. 🥜 Snickers
7. 🍫 Tupla
8. 🥛 Vaniljakastike
9. 🍕 Roiskeläppä
10. 🟢 Vihreä kuula

- **Only one food is on offer at a time:** the best one unlocked on the current bike. When the next
  food unlocks it replaces the previous one.
- Each food has a **top speed** on each bike (table below). That is all a food is: there are no
  watts or other numbers.
- A newly unlocked food does nothing until you eat it. The **first bite** of a new food switches
  you to its speed and fills the tank.
- Foods unlock by **kilometres ridden on the current bike**. Riding hungry (10 km/h) therefore
  unlocks things more slowly than riding fed.

## Bikes

| | Bike | Speed range |
| --- | --- | --- |
| 1 | 🚲 Steel hybrid | 15–20 km/h |
| 2 | 🚴 Lightweight randonneur | 20–28 km/h |
| 3 | 🚀 Carbon bike | 28–40 km/h |

- A new bike is offered once you have ridden enough kilometres on the current one: **3,000 km** on
  the steel hybrid, **9,000 km** on the randonneur. By then all ten foods are unlocked.
- The upgrade is a button; nothing happens until you press it.
- On a new bike the **food ladder starts over** from Vesi, with a full tank, and the bike's
  kilometre counter starts at zero.
- A new bike on Vesi is exactly as fast as the old bike on Vihreä kuula. The bike itself gives no
  speed; it gives a new, faster ladder.
- After the last food on the carbon bike there is nothing more to unlock. The ride goes on at
  40 km/h for as long as you keep eating.

## Top speed by food, km/h

The steps grow: the last step on each bike is three times the first, so the long waits late in a
bike are rewarded with bigger leaps.

| Food | Steel hybrid | Randonneur | Carbon |
| --- | --- | --- | --- |
| 1 Vesi | 15.0 | 20.0 | 28.0 |
| 2 Banaani | 15.3 | 20.4 | 28.7 |
| 3 Karkki | 15.6 | 21.0 | 29.5 |
| 4 Sipsit | 16.0 | 21.7 | 30.5 |
| 5 Bounty | 16.5 | 22.4 | 31.7 |
| 6 Snickers | 17.1 | 23.3 | 33.0 |
| 7 Tupla | 17.7 | 24.3 | 34.5 |
| 8 Vaniljakastike | 18.4 | 25.4 | 36.2 |
| 9 Roiskeläppä | 19.2 | 26.7 | 38.0 |
| 10 Vihreä kuula | 20.0 | 28.0 | 40.0 |

Formula: step *k* (1 to 9) has weight 1 + (k − 1) / 4, and the bike's range is shared out in
proportion to the weights, rounded to 0.1 km/h.

## Unlock distances, km on the current bike

| Unlocks | Steel hybrid | Randonneur | Carbon |
| --- | --- | --- | --- |
| Banaani | 15 | 20 | 30 |
| Karkki | 40 | 60 | 85 |
| Sipsit | 80 | 125 | 200 |
| Bounty | 150 | 250 | 450 |
| Snickers | 250 | 500 | 950 |
| Tupla | 450 | 900 | 2,000 |
| Vaniljakastike | 750 | 1,750 | 4,200 |
| Roiskeläppä | 1,200 | 3,300 | 8,800 |
| Vihreä kuula | 2,000 | 6,250 | 18,500 |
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

Total distance carries over from bike to bike, so a new bike keeps its scenery. Restarting the
ride closes them again. Scenery is only for show: it changes nothing about speed or energy.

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
| Climbers on a rock spire | Mountain ridge | 4 |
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

Some need the right moment as well as the right place: northern lights, shooting stars, fireworks
and will-o'-the-wisps only come at night, a solar eclipse only by day in dry weather, and a rainbow
only in the minutes after rain has stopped (which is why its weight is so high).

The Moon has its own few sights (rocket launch, monolith, aliens playing football, a buggy race)
and nothing from Earth. Sights change nothing about speed or energy.

## What each bike looks like

| Bike | Cockpit | Hands | Cycling computer |
| --- | --- | --- | --- |
| Steel hybrid | Flat bar with leather grips, bell, wicker basket | Bare | Small black-and-white screen: speed only |
| Lightweight randonneur | Drop bar, clip-on aero bars, roll bag | Gloves | Colour screen: speed and distance |
| Carbon bike | One-piece carbon bar, carbon aero bars, deep rim, slim bag | Gloves, a sports watch and a black jersey | Colour screen: speed, distance, power, cadence and a map |

Power and cadence on the carbon bike's computer are for show. They are worked out from the speed
and play no part in the rules.

## Camera

Press **C** or the 📷 button to take a photo. The left hand whips out a camera, and the picture is
the view as it was at that moment: the scene and the bike, without the HUD, with
`rando.kampiapina.com` in the bottom left corner. The latest photo sits in the bottom right corner
of the screen, where it can be saved as a JPEG or put away. Photos stay in the browser; nothing is
uploaded.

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

## Top list and restart

- The top list ranks riders by their **longest ride**: total kilometres over all bikes.
- Restart puts you back at 0 km on the steel hybrid with Vesi. Your longest ride stays on the list.

## Who decides

- For a signed-in rider the server runs these rules and has the last word. The browser sends only
  what the rider did (ate, upgraded, grabbed the drink, restarted) plus a heartbeat every 20
  seconds; it never sends a distance, a speed or a tank level. The server works the ride out from
  the time that has passed, and it picks the moment the energy drink appears.
- A guest's ride lives in the browser only, with the same rules. A new account may bring along up
  to 25 km of guest distance.
