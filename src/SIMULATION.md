# How Saltline simulates item effects

Put a dry belt knife in a roll-top dry bag and another in a canvas satchel. Wade through the tidal shallows. The first knife stays dry. As the second knife gets wet, its **Rusting** effect shows the rate of damage in salt water. On dry land, the knife stops rusting. Check **Drying** near a fire. Both knives keep their original mass.

## What persists on the coast

The world seed fixes the land, coastal elevation, tidal banks and building locations. A save holds only changes and observations for those systems. The modules run as classic scripts in the order in [index.html](../index.html). Their model hooks run from the Journey constructor and its action clock. Menus and drawing do not advance the clock.

- [Districts](districts.js) shapes continuous scrub, creeks, yards and streets around the seeded survey. [Interiors](interiors.js) groups fixtures by work and later occupation. New worlds use the current generator in [Coast](coast.js). Older worlds retain their original generator version. [Tales](tales.js) supplies settlement names and traders’ greetings.
- Risk follows northward progress from the interpolated quay line with a smaller eastward increase. It affects animal populations, hearing, pursuit, hunting yields and initial supplies. The extra reserve has an independent item roll. The ordinary roll and grade range are preserved in older worlds. A moved neighbourhood chest loses the delivery flag when it becomes personal storage.
- [Wildlife](journey.js) uses the clock, seed and den for staggered five-minute moves. Distant patrols advance during rest. Nearby combat resolves at most once per action. A set of occupied tiles prevents collisions while the world changes around a route.
- [Exploration](sight.js) permanently records outdoor terrain in a packed bitset. Darkness, fog, gear and lighting affect the radius of new exploration. The first step across a building threshold records its lot and reveals its entire floor. A radio bearing can mark a destination without surveying it. Routes across explored ground recheck live obstacles along the way. Walls still physically stop movement and shots.
- [Tides](tides.js) compares each flat’s elevation against a 744-minute cycle with a fortnightly variation and a storm surge. At low water, parcels arrive by district. Items released to the current keep their serials and contents. Fishing pressure recovers by elapsed time. Recorded observations, specimens, visitor familiarity, creels and escaped fish survive reloading.
- [Households](home.js) split a claim into two bays along its longer axis. Windows, partitions and furnishings are saved on the base. A display slot lives on the actual item inside its fixture. A temporary index tracks active surfaces. Dragging preserves the original contents. Mug volume contributes to weight and heat falls with elapsed time.
- [Restoration](restoration.js) keeps installed parts, hull state, cargo and position with each project. [Shortwave](airwaves.js) keeps a tuning log and stores a bulletin on its cassette. Packet mail remains in [mesh](mesh.js). [Field notes](history.js) handles the upright piano, personal writing, individual lock keys and powered quays.
- The ingredient pass in [Journey](journey.js) skips protected items, their descendants and display pieces. Move the real object between containers to keep its history, condition and markings.

## Where the behaviour lives

| Layer | Responsibility | Example |
| --- | --- | --- |
| [Stock](stock.js) | Shared item definitions and named material properties | Fully saturated steel loses six condition points per day in salt water. Copper corrodes at a different rate. |
| [Journey](journey.js) | Clock, individual copies, locations, actions and exposure | A knife has its own serial, condition, wetness, bag link and last update minute. |
| [Material qualities](traits.js) | Individual properties, processing and positive effects | Fluffy linen can become fluffy cloth, then yarn. In a dressing it becomes absorbency. |
| [Fittings](fittings.js) | Matches selected parts to the function of a structure | A well-balanced rotor improves wind generation. The benefit stays with the turbine if moved. |
| [Wardrobe](wardrobe.js) | Resolves selected garments by serial and verifies a change before moving anything | Exchanging a coat on a full rack frees one place. Removing a garment from a bag also frees space in its parent bags. |
| [Buildings](base.js) | Persistent ownership, floor plans, insulation, local heat and drying | A sealed cottage protects supplies and a stove dries them until the last log burns out. |
| [ItemSimulation](effects.js) | An ordered list of rules for moisture, surface damage, freshness, combustion and durability | A rule can advance the item, report an effect, or do both. |
| [Inventory](inventory.js) and [conditions](conditions.js) | Display the rule results and route actions back to the world | The inspector, K list and HUD all use the same effect identifiers. |

This is a hybrid object-oriented and data-driven design. The world and simulation are objects. Each saved copy is a plain record. Two items can share a behaviour by using the same material or the same definition fields. This keeps saving and loading straightforward and avoids a subclass for every item and condition combination.

## From component to finished item

The source lists in [traits.js](traits.js) describe eligible finds. A roll derived from the world seed and item serial assigns one quality to roughly 22% of those items. Another 2% get two when possible. This leaves the world random stream untouched. Older saves receive one pass over existing supplies. Crafted items with component records retain their old ratings. New crafts, strips and dismantles bypass discovery.

`traits` holds the properties of a copy. A selected recipe passes on only compatible properties, with explicit conversions for processing. `bonuses` records the benefits on the finished copy. Each matching rule runs once per batch. Every output has its own arrays and retains the names, serials and qualities of the inputs. Stripping can recover a compatible property once. Damage, wetness, mutable condition and grade remain separate.

The [picker](choice.js) and completed recipe share the same preview rules. A chosen order sends the recipe, batch count and ingredient serials. Each batch inherits properties from its own ingredients. Journey checks the exact ingredient counts, access, equipment, protection and condition again before spending materials or power. Without an explicit selection it favours ordinary pieces, breaking ties by effective quality. Protect an item to exclude it from automatic and manual choices.

## Containers and buildings

`Journey.bagSlots` names three equipment slots in `s.kit`. Each carried supply links to a particular bag by serial through `bagId`. Removing an empty bag can change the order of the ribbon without changing the other bags’ contents. The volume limit applies to each bag separately. The weight limit includes every equipped bag, worn garment, wielded tool and carried supply. World storage can contain independent loaded bags. Carry version 4 repacks older saves once and leaves overflow in a recoverable pile. Test-only folded samples add no capacity.

Item mass uses the stock definition or the recorded mass of the catch, plus the liquid in a mug. Wetness contributes no mass. Load limits, travel costs and transfer previews all use the same rule.

Rain shells start to leak below 60% condition. `Stock.rainIngress` scales precipitation by seam condition and weather. `Journey.conditions` accounts for outer layers and waders. An intact waterproof bag protects all of its contents. A temporary seal protects the treated item alone. Only direct saltwater exposure causes material damage. Rain still affects drying, warmth and comfort.

Pitching moves a tent item from the pack into the tile fixture’s `roll` field. `Journey.camps` indexes pitched tiles from saved changes. Packing checks the roll, lamp and blanket together against weight and volume. The whole bundle goes into one equipped bag or onto the vacated tile. `ageCamps` exposes the fly to each weather interval. A rest preview copies the occupied tent before advancing it, leaving all real gear untouched. The site bonus is derived from the roof and standing trees each time, so changing the surroundings changes the result.

Each building has a stable key for its map version and seed. The building index includes open doorways and holes in the roof. A claim changes the same footprint used by wildlife movement, material exposure, storage, rendering and the map. Rebuilding the world restores the original geography before applying improvements. Saves from before the new survey generator retain version 1.

The [clothes panel](clothes.js) keeps a temporary preview. The save retains only the physical garments, equipment links, containers and Mae’s skin dampness. Old saves estimate skin dampness from worn fabric. A change immediately removes contact with wet clothing. Over subsequent clock steps, skin moisture approaches the greater of environmental exposure and half the moisture in worn fabric. Socks and headwear contribute less than a wet torso. Packed garments can be drying while Mae gets wet, or the reverse.

A clothes rack owns up to four items. Their order determines the world art. [HomeLife](home.js) tracks loaded racks through clock steps, even off screen. A rack under cover gets twice the normal evaporation rate. Active heat accelerates drying further. Rain, snow and shallow water reaching the fabric cancel both benefits. When hauling, use the trailing tile for exposure. Racks bypass ordinary cabinet catch-up and the crafting stock list.

## Tasks

[Tasks](tasks.js) starts a personal record with a validated, adjacent market conversation. Reports, broadcasts, repeat deliveries and counter conversations all go through `hearTask`. A radio request can post a map bearing. Signing the address book requires meeting the resident. Keep the record with the survivor in multiplayer saves. `taskRows` checks shared buildings, repairs and supplies when the journal opens or receives a world update. The journal can therefore credit a crewmate’s work without sharing their radio traffic.

## Time, saves and costs

- The action clock and the optional live clock call the same world update. The live clock advances one game minute every three seconds of idle play. Menus and unfocused tabs pause it. Drawing frames never consumes fuel.
- The world clock stays precise. In [survival.js](survival.js), `Almanac.dayPhase` uses the same seasonal sunrise and sunset times as the weather model. Every three hours, the world seed gives an observation error of up to 25 minutes in clear daylight or 55 minutes otherwise. Interpolation between observations avoids jumps. Reopening a menu or reloading a save gives the same estimate.
- A working, carried watch or powered radio supplies the exact time. Journal entries record whether the original reading was estimated. The [radio panel](receiver.js) previews incoming messages without changing read state. Opening a message clears its unread flag in the shared 40-message history.
- Carried items update as time passes. Actions use steps of up to 30 minutes and split at weather changes and stove burnouts. Heat speeds drying. The simulation keeps precise warmth and moisture values across steps. The weather panel and tile inspector describe warmth as Warming, Cooling, Steady or Freezing. Gear shows Dry, Damp, Wet or Soaked.
- Stored copies catch up when their container is accessed, using elapsed game time, its moisture level, cold storage and containing bags. Distant storage uses its local moisture setting. Powered heaters extend the drying interval only for powered minutes. Previously unheated time settles first. Display items follow the local air during each power and weather interval.
- A heater reaches five tiles within its own building or outdoors. The doors project also boards original wall gaps. A continuous perimeter, intact roof, secured doors and closed windows extend heating to the whole building. Warmth, crop growth, displays and storage use the same electric heat check.
- A fixture in transit stays in the save with its nested contents and previous tile. [Furniture movement](towing.js) travels one step at a time. [The simulation](base.js) ages the items against shelter, water and heat at the load's tile. In-transit fixtures leave the station and material lists until placement.
- [Supply selection](journey.js) uses the same copies for preview and commit. It scans the four-tile neighbourhood and the player's current claim, deduplicating by tile. A searched cabinet outside a claim supplies only deliberately deposited items. Withdrawing them clears the deposit flag.
- [Work scenes](work.js) start only after a successful action. A batch order plays one scene for the entire order. Crafting, placing and repairing commit without advancing the simulation clock. The simulation consumes resources, creates output and queues a save once. Playback uses the display clock and deterministic drawing functions. Skip only changes the time spent watching. A collapse takes priority over playback.
- The moisture rule integrates wetness over the interval, including the expiry of a seal. The damage rule applies this exposure only during saltwater immersion. Rust, corrosion and wet wear are material-specific descriptions of the resulting damage. The cumulative waterWear field records actual condition points lost, even across repairs. Older saves begin that history at the first update with this version.
- Inspecting a copy projects one hour in its present surroundings. A change of weather, clothing or container during the coming hour can change the result.
- Fuel, condition, moisture and timers persist. Descriptions and filters are recomputed. The game models controlled torch combustion. Fire does not spread through arbitrary items, buildings or terrain.

## Extending the system

For another hand-held light, supply a burn definition with minutes, light and maxWet. The alternate light in [the tests](../tests/logic.js) uses 11 minutes of fuel, two extra tiles of sight and its own moisture cutoff. The same rules handle ignition, fuel and burnout. A distinct visual model, recipe or way of obtaining it still needs its own content.

For a new process such as freezing, add its inputs to the environment, put any persistent state on the individual copy, define the process in effects.js and register it in the ordered rules. Use advance for elapsed-time changes and describe for visible properties. Describe and inspection must leave gameplay state untouched. Rules that depend on another rule's output must follow it, as surface damage follows moisture. The current forecast and rest preview copy flat fields. Clone any future mutable nested state before simulating it.

Test both sides of the threshold, a save and reload, a long action versus single-minute steps, and the interaction with storage. A genuinely new action or a process that affects neighbouring tiles also needs world logic. The item rules alone cannot simulate a spreading fire.

## Design references

- [Cataclysm: Dark Days Ahead's JSON flags](https://docs.cataclysmdda.org/JSON/JSON_FLAGS.html) distinguish item capabilities from state applied to individual copies. Its WET flag is an example. Saltline stores a continuous moisture value and derives the direction of change.
- [Ostranauts conditions](https://ostranauts.wiki.gg/wiki/Condition) and [condition triggers](https://ostranauts.wiki.gg/wiki/CondTriggers) connect object state with available interactions. Saltline shares a wetness check between the torch's reported condition and the action that lights it.
- The [Dwarf Fortress temperature reference](https://dwarffortresswiki.org/index.php/Temperature) describes how material properties govern responses to heat, including ignition. Saltline applies that design principle to material-specific wet wear. It uses an explicit ignition action for a pitch torch.
