// Site numbers group towns by district and use. The third site
// in each group is a staffed quay. Its entry is the trader's own voice.
const Tales = {
  districts: ['Lampwick', 'Glasshaven', 'Cinder Ness', 'Eel Fen', 'Herringby', 'Lye Reach', 'Last Light'],

  intro: [
    'Since the bank broke at Lampwick, the tide comes right up the high street. At low water you can still make out the double yellow lines.',
    'You’re Mae, a salvor. Your neighbours have moved their kitchens upstairs and the market out onto the quays. The old net loft and the cottage up from Home Quay are standing empty. You could start there.',
  ],

  sites: [
    // Lampwick
    [
      'Kiln Wood',
      'Gwen’s time sheet',
      'Mae, you put down half a day for the last job up here. It takes half a day just to get the clay out of your boots. Claim your travelling time as well, love.',
    ],
    [
      'Ropewalk',
      'Delivery round',
      'Mrs Finch used to sort the letters into streets. Now she sorts them by the colour of the roofs, which is a help to those of us doing the round from the railway embankment.',
    ],
    [
      'Home Quay',
      'Josie Finch',
      'I weighed letters on these scales for thirty years in Ropewalk. There’s a little mark here at four ounces where I used to let a fat one through.',
    ],
    [
      'Gull Flats',
      'Toll keeper’s daybook',
      'A bath floated up against the old ticket office. I’ve had two crops of carrots out of it already. First time in my life I’ve been able to lift them standing up.',
    ],

    // Glasshaven
    [
      'Bottle Works',
      'Night shift returns',
      'My apprentice cut the gas at six. By half six a gross of green bottles had floated clear of the packing shed, all standing up. I’ve entered the lot under breakages.',
    ],
    [
      'Jubilee Row',
      'Removals docket',
      'Number ten wanted just the kitchen door on the van, the one with the children measured up one edge in biro. Packed it between two mattresses.',
    ],
    [
      'Mill Wharf',
      'Len Firth',
      'I used to get a penny back on every bottle I took up to the works. The day the packing shed flooded I was a rich man for about twenty minutes.',
    ],
    [
      'Bell Sands',
      'Beachcomber’s diary',
      'Some of the green glass has gone milky at the edges. I put a piece in the barrel polisher with a spoonful of sand and ran it off the dynamo. Ruth wears it on a chain.',
    ],

    // Cinder Ness
    [
      'The Incline',
      'Lamp room ledger',
      'Eighteen months since they shut the pit. I charge lamps for the allotment men now. They still hang their brass discs on the board when they go out.',
    ],
    [
      'Pit Terrace',
      'Miners’ club minutes',
      'Mrs Price proposed we knock through to the surgery so both premises could share one boiler. Seconded by Mr Price, first words between them since the strike. Carried with a club hammer.',
    ],
    [
      'Coal Staith',
      'Kit Price',
      'I was the first woman on these staiths and the last to get a locker. Come to think of it, Mae, you’re leaning on it.',
    ],
    [
      'Black Wash',
      'Page from a tide table',
      'Dad comes down with a bucket for the sea coal every morning. Forty years he spent bringing the stuff to the surface. Says it’s about time it met him halfway.',
    ],

    // Eel Fen
    [
      'Pump Wood',
      'Pump house log',
      'Both engines together will pull the water down here in five minutes. Go up to the Square and you’ll see where it comes out. I’ve been running one at a time on the kitchen timer.',
    ],
    [
      'The Square',
      'Sister Kaur’s rounds',
      'Six more with the fever. I’ve taken the little back room at the hall for a second surgery. Mrs Lake has lent us her good sheets and a wireless that only gets the racing.',
    ],
    [
      'Fen Sluice',
      'Dot Lake',
      'I had my wedding breakfast in that hall up the hill when the floor was still level. We had eels in white sauce and my mother had a plate of chips in protest.',
    ],
    [
      'Reed Beds',
      'Bird count',
      'Lapwings, 142, on the school playing field at first light. Went up twice. Through the glasses I could just make out a fox picking its way along the touchline.',
    ],

    // Herringby
    [
      'Anchor Works',
      'Gantry log',
      'Main crane derated to twelve tons pending inspection. Spent the morning lifting a piano to the top floor of the market hall. One ivory key missing, as before.',
    ],
    [
      'Market Hill',
      'Auctioneer’s notebook',
      'First lot in the household sale was my own bed. Got three pounds more than I paid for it. Slept very badly on the settee.',
    ],
    [
      'Breakers Quay',
      'Arif Malik',
      'We used to set our watches by the noon hooter at Anchor Works. I sold it for scrap last Easter and I’ve been ten minutes late ever since.',
    ],
    [
      'Chain Bank',
      'Coastal erosion study',
      'Dug a test pit by the slip with the bottom half of a biscuit tin. Fourteen inches down I found the ten pence piece I dropped here yesterday. Came home quite frightened.',
    ],

    // Lye Reach
    [
      'Bleach Works',
      'Safety officer’s report',
      'The training film says the siren will continue to sound until the air is clear. The siren is six feet under. I’ve spliced that bit out of the film.',
    ],
    [
      'Chapel Lane',
      'Choir register',
      'Val brought a cassette of the Christmas service for us to learn the descant. You can hear the doors open halfway through the first hymn. My husband coming in late from work, as plain as anything.',
    ],
    [
      'Customs Cut',
      'Val Dyer',
      'I sang at that chapel for twenty years before I took the lease on the bonded stores. The echo’s better down here and I get to pick the hymns.',
    ],
    [
      'White Marsh',
      'Customs notebook',
      'Examined one upright piano from Herringby, consigned to the chapel. Found thirty-six tins of Dutch tobacco behind the lower panel. One ivory key missing.',
    ],

    // Last Light
    [
      'Radio Wood',
      'Forester’s pocket diary',
      'My first paid job was cutting a path through the pines for the men who put the mast up. Today I cut it again for the men taking it down. Forty-one years between the two cuts, give or take a fortnight.',
    ],
    [
      'Lookout Row',
      'Dressmaker’s order book',
      'We laid a kitchen door across two trestles to make a cutting table. While the kettle boiled I stood it up against the wall. In my stocking feet I come up to a line marked “Susan, no shoes”.',
    ],
    [
      'East Pier',
      'Sid Coates',
      'I wore a hollow in the lantern house floor doing my rounds. They docked me two pounds for it when I gave up the keys.',
    ],
    [
      'Seal Rock',
      'Keeper’s private log',
      'Got a postcard from the new keeper at the other end of the county. He’s drawn a plan of his vegetable plot on the back. We’ve been arguing about the distance between rows of onions since we were boys.',
    ],
  ],

  // Each trio belongs to the site at the same index above.
  outposts: [
    // Lampwick
    ['Clay Pits', 'Clamp Kilns', 'Coppice End'],
    ['Twine Court', 'School Croft', 'Railway Bank'],
    ['Net Loft', 'Post Steps', 'Tar Shed'],
    ['Toll Cottage', 'Plover Gut', 'Old Halt'],

    // Glasshaven
    ['Cullet Hill', 'Silica Siding', 'Furnace Six'],
    ['Piano Lane', 'The Prefabs', 'Gas Yard'],
    ['Malt Stairs', 'Barley Dock', 'Flour Chute'],
    ['Long Scar', 'Halfpenny Bar', 'Chapel Buoy'],

    // Cinder Ness
    ['Drift No. 2', 'Heapstead', 'Winding House'],
    ['Colliers’ Club', 'Baths Corner', 'The Hollies'],
    ['East Tip', 'Trimmer’s Walk', 'Weigh Office'],
    ['Jack’s Cut', 'Slack Bank', 'Jet Strand'],

    // Eel Fen
    ['Engine Drove', 'Alder Carr', 'Drain No. 4'],
    ['Parish Hall', 'Butter Cross', 'Friars’ Walk'],
    ['Lock House', 'Eel Racks', 'Toll Bridge'],
    ['Sedge Holme', 'Heron’s Knee', 'Far Hide'],

    // Herringby
    ['Proof Shed', 'Billet Yard', 'Hammer Lane'],
    ['Market Hall', 'Drapers’ Steps', 'Penny Arcade'],
    ['Scrap Dock', 'Curing House', 'Net Green'],
    ['Coble Slip', 'Red Shingle', 'Anchor Spit'],

    // Lye Reach
    ['Tank No. 3', 'Chlorine Yard', 'Salt Pans'],
    ['Vicarage End', 'Choir School', 'The Almshouses'],
    ['Excise Yard', 'High Steps', 'Bonded Stores'],
    ['Ague Bank', 'Tide Gates', 'Reeve’s Gut'],

    // Last Light
    ['Mast Road', 'Relay Hut', 'The Firebreak'],
    ['Cresset Hill', 'Keeper’s Close', 'High Battery'],
    ['Stone Slip', 'Lantern House', 'Café Steps'],
    ['Outer Teeth', 'Blue Pool', 'Guillemot Ledge'],
  ],
};

// A building keeps its evidence even when its furniture has moved on.
// Town premises can change use between seeds. Read their earlier marks
// from the actual building type, then look for the local story below.
const ShoreStories = (() => {
  const marks = {
    house: [
      'Three layers of flowered paper curl off the plaster. Underneath, a sum for the cost of papering.',
      'The boards are dark with polish except for a pale strip the width of a single bed.',
      'A spring on the back of the letter flap once rang a little bell in the kitchen.',
      'A dog scratched at the bottom of this door for years. The carpenter patched it with lino.',
      'In the skirting, a little arch has been cut for a train set to go round the bend.',
      'A kitchen range stood here. The tiles either side carry a pattern of blue windmills.',
      'Pinholes run in a scallop round the room. A twist of pink bunting still hangs on one tack.',
      'There are two doorbells. The top one says “Lodgings” in the careful hand of a signwriter.',
      'A strip of carpet under the skirting shows what colour the whole room used to be.',
      'Someone tested five shades of yellow behind the kitchen door. The room ended up green.',
      'The pantry vent has a square of fine net over it, darned in red cotton.',
      'The hearth has two heel marks in it, just the distance apart for a rocking chair.',
      'A newspaper cutting about a school swimming gala has been varnished onto the wall.',
    ],
    clinic: [
      'A painted rabbit on the wall has one ear rubbed away, just at pram height.',
      'The eye chart faces a long strip of mirror. All the letters are backwards.',
      'The old bell push is worn through to brass under the word “Night”.',
      'A slit in the plaster took repeat prescriptions. One is still wedged in sideways.',
      'A brass plate asks patients to bring their own spoon on baby weighing days.',
      'Tile numbers run down to the floor. The lowest one has a tiny pair of feet painted beside it.',
      'A row of coat hooks has little enamel discs for the order in which you’d be seen.',
      'White paint ends in a perfect arc where a curtain used to swing round the couch.',
    ],
    inn: [
      'The dartboard’s long gone. The plaster bears a marvellous record of the misses.',
      'A little hatch at elbow height served the snug. An inch of brass has worn off the sill.',
      'There are old cribbage scores under the varnish and one emphatic “paid in full”.',
      'A blue brewery tile shows a hare leaping over a barrel. The hare’s been given spectacles.',
      'Old handbills share a nail. The same accordionist gets top billing on every one.',
      'Two grooves lead from the cellar hatch. The wider one took the big holiday barrels.',
      'A tariff above the door gives the price of a single room with and without a fire.',
      'A yellow notice admits children only in the company of a darts team.',
      'A slash in the fireplace marks the height of the flood when the pub last changed hands.',
      'The little square hatch for off-sales still has a brass handbell on a piece of string.',
      'Pale rings on the window ledge show where the regulars left their glasses during a smoke.',
      'The local domino league put a little brass cup on the lintel and never lost it again.',
      'The public clock has two lines at closing time, five minutes apart.',
      'Half the mirror behind the bar still promises better beer in the lounge.',
    ],
    lab: [
      'A diagram on the wall brings power in on three black lines. It goes out on forty.',
      'The rubber floor has two deep heel marks where a man stood to throw the main switch.',
      'A row of porcelain insulators climbs the wall. A swallow built between the top two.',
      '“Ring before switching.” Beneath it, six telephone numbers in order of seniority.',
      'Pale rectangles on the wall show where the meters hung. Each one had a little enamel name.',
      'An electrician marked the buried cable run in white paint right across the doorway.',
      'Stains below the battery racks have eaten pits in the concrete.',
      'A copper earth strip disappears through the floor. Half a dozen initials are punched into it.',
      'A painted hand points to the night bell. All the fingers but one have blistered off.',
      'A row of test lamps sits high in the wall, each with its own little dark hood.',
      'The electrician’s rubber mat wore thin enough to show the tile pattern through it.',
    ],
    boat: [
      'Rows of square nail holes run the length of the room, a fathom apart.',
      'A mesh gauge is scratched in the sill. The smallest gap says “Whitebait”.',
      'A sailmaker’s palm left a row of tiny round dimples where it hung against the plaster.',
      'The high hooks have strands of tarred hemp on them. The low ones have fine green nylon.',
      'Boats’ names run round the walls in different hands, each with a tally of pots.',
      'The floor slopes to a narrow drain choked with old scales and little pink shells.',
      'A long groove leads up to the beam where they hauled the wet gear in.',
      'Red cork dust fills the joints between the boards. The place still smells of pitch.',
      'There are brass eyes for stretching a seine and one lower set for an apprentice.',
      'Black arcs on the wall mark the swing of a row of lead weights.',
      'A trawl pattern is drawn full size on the floor. The last foot runs up the wall.',
      'A mending needle has been traced round in pencil to show how to wind the twine.',
      'Copper nails hold down a strip of leather where the lines ran over the sill.',
    ],
    shed: [
      'The tally above the loading door counts sacks going out full and coming back empty.',
      'A chain ran over a pulley here. The beam has been turned over to give it a second life.',
      'The bottom course of brick has been rubbed round by the wheels of a hundred barrows.',
      'A list of weights chalked on the lintel ends with “plus boy, six stone”.',
      'Pairs of dark circles on the floor show where the oil drums stood through summer.',
      'One wall has a ruled scale for measuring timber and a second for charging for it.',
      'An enamel notice puts the cost of a lost store key at half a day’s pay.',
      'Dust on the rafters thins out in long strips where the old stock was laid up to season.',
      'A corner of the old delivery book has stuck fast to the wall under a coat of whitewash.',
      'The walls have rows of empty sockets for shelves. The bottom row bows in the middle.',
      'A faded loading chart gives every cart horse its own column.',
      'A sloping groove through the sill let one person roll a full cask in on their own.',
      'A pencil tied to a string wore a little fan across the white paint by the hatch.',
    ],
    store: [
      'Paper price tickets have left a ladder of pale rectangles on the dark panelling.',
      'A delivery round is painted on the glass, with an extra stop on pension day.',
      'The shop bell wire has cut right through the top of the door frame.',
      'There’s a penny slot for chocolate in the outer wall. A button’s jammed in it.',
      'An advert for strong tea doubles as a calendar. Someone’s circled every payday.',
      'A row of pencil marks on the sill measures out ribbon by the yard.',
      'The paint behind the counter is worn white where the grocer tied off the parcels.',
      'Hundreds of drawing pins have left a dark square beneath “Rooms to let”.',
      'An old sign offers to take back clean jars. The word “clean” has been underlined twice.',
      'Little metal chutes brought loose grain down from the loft. Each has a tin tongue.',
      'The bicycle delivery boy kept a league table of dogs inside the door.',
      'A little ledge beside the change tray is just wide enough to rest a walking stick.',
      'The sign for home delivery has a brass hook beneath it, at just the right height for a cap.',
      'A strip of flypaper has caught the corner of an order for ten pounds of golden syrup.',
    ],
  };

  // The two works in each yard shared a trade. Their positions vary.
  const yards = [
    [
      'Clay dust has settled in the hinge of a tiny hatch marked “Samples”.',
      'A child pressed a hand into a wet brick. A much bigger print sits beside it.',
      'The men knocked their boots against this step until they wore it thin. Red clay fills the gap.',
      'A row of roof tiles forms an awning. Underneath is a price for each colour of glaze.',
    ],
    [
      'Little drops of green glass caught in the mortar pick up every bit of light.',
      'A sales board shows a dozen bottle necks and the cork that fits each one.',
      'A reject bottle has been set in the window. Its neck bends back like a swan’s.',
      'A line on the floor kept the cold end men away from the hot glass.',
    ],
    [
      'Coal dust packed into a pencil sketch of the pit has picked out every seam.',
      'A little tin canteen hangs on the wall, stove in on one side by a runaway tub.',
      'The cage bell code is stamped on a plate beside the lunch whistle.',
      'Marks on a beam show how far the floor sank as the men worked the seam below.',
    ],
    [
      'A wheel on the wall told the morning crew which engine had the night off.',
      'A painted line marks the lowest level the pumps could hold at a spring tide.',
      'A wall chart gives the time to fill a drain for every setting of the valves.',
      'A pair of brass taps let a man wash his hands with water from either side of the gates.',
    ],
    [
      'The floor drops half an inch round four stud bolts. Something heavy ran here for years.',
      'The wall is peppered with beads of iron. There’s one in the face of the clock.',
      'Every hook has a painted outline. The biggest pair of tongs took three hooks.',
      'A tiny anchor is punched into the brass of the pay window.',
    ],
    [
      'Pale streaks in the floor paint show the path the mixing carts took.',
      'A running man on a green sign has a little square of gauze over his mouth.',
      'A row of faded test papers hangs below a long list of air readings.',
      'The low bricks are glazed white. You can still read the cleaning rota on them in grease pencil.',
    ],
    [
      'Wooden blocks on the wall hold a dozen test lengths of aerial wire.',
      'A scored line in the floor shows the reach of the mast in high wind.',
      'A climbing belt hangs above the door with a little plaque for thirty years of service.',
      'The practice mast just reached the rafters. Two black heel marks are still up there.',
    ],
  ];

  // Existing harbour traders still come back to their own premises.
  const business = [
    'Josie has sewn seven mailbags from sailcloth. A letter for a blue roof keeps changing bags.',
    'Len sorts empties by sound. A row of green circles on the sill is labelled “Ask Ruth first”.',
    'Kit’s locker number is on the new key board. Under it, nine more women have added their names.',
    'Dot’s parcel labels say “No eels” on one side. Turn them over and they all say “Mother”.',
    'A little clock above Arif’s trade sheet is set ten minutes fast. His customers have signed it.',
    'Val has drawn a stave across the customs board. Each new delivery gets the next note.',
    'Sid weighs onions on a letter scale. There’s a new record on the wall, in three kinds of ink.',
  ];

  // Four town buildings then the three named outposts, in Tales.outposts order.
  // Each pair describes either a place stripped and left or a recent stopover.
  // Outposts and a few fixed addresses also have their own original fabric.
  const places = [
    // Kiln Wood
    [
      [
        'The last load of bricks went to raise the hearths at Ropewalk. The cart never came back.',
        'Someone’s used three still-warm bricks to press the damp out of their socks.',
      ],
      [
        'Only the clay prints of a row of children’s boots remain. Every pair pointed out.',
        'Small clay footprints lead to a nest of sacking. One sock is inside out.',
      ],
      [
        'The yard men signed for their final wages in thumbprints of red clay.',
        'A pay slip folded into a cup holds a little milk, still white on top.',
      ],
      [
        'The last shift clocked off in a hurry. Gwen went back and filled in everybody’s overtime.',
        'Gwen’s pencil has a fresh point. Someone’s worked out the hours from dusk to dawn.',
      ],
      [
        'The rails went for scrap. A long trail of rusty sleepers leads away from the pit.',
        'Two coats have been laid over the inspection pit to make a springy bed.',
        'Clay Pits tram numbers are punched into the brake blocks lined up for turning.',
      ],
      [
        'The last firing was all drainpipe. Half a pipe holds the door open.',
        'A potter’s handprint in the ash is still sharp. Five fingers and a wedding ring.',
        'The firebrick arch at Clamp Kilns has sagged to exactly the shape of the iron former.',
      ],
      [
        'Someone took every hurdle down to the bank. Only the withies too short to bind them remain.',
        'A fresh curl of hazel is tied in a bow round the end of a bedroll.',
        'Coppice End’s bundles of rods left a green stain on the loading wall each spring.',
      ],
    ],
    // Ropewalk
    [
      [
        'The house numbers came off in one piece. The strip of wood is labelled “Take to Josie”.',
        'A painted slate weighs down the blankets. “Blue roof, two chimneys, dog all right.”',
      ],
      [
        'The post went up the bank. A rusty hook hangs where the last sack caught.',
        'There’s a damp postbag for a pillow. Letters inside crackle when you touch it.',
      ],
      [
        'A faded washing list has a forwarding address. Somebody lives in a railway carriage now.',
        'Steam beads the glass beside two school shirts drying on a length of bell wire.',
      ],
      [
        'The mail round in red pencil ends abruptly in a little drawing of a rowing boat.',
        'The new delivery round is still wet with ink. It starts at the high water mark.',
      ],
      [
        'Every length of line in the court went into a handrail up the embankment.',
        'A little hammock of freshly plaited twine still sways in the draught.',
        'A jack for twisting twine stood in the front room. The handle wore a circle in the wall.',
      ],
      [
        'The last names on the school roll all have the same new address. “Upper train.”',
        'A damp wool blazer is bundled under a head-sized hollow in the hay.',
        'School Croft’s old treatment room still has a chart of clean and dirty fingernails.',
      ],
      [
        'The ironwork went to the boat steps. Someone left a tracing of how it fitted together.',
        'Fresh soot on the kettle. A sleeper has ruled a timetable for the tide in the dust.',
        'Train lamps once hung in order of departure. The last hook reads “Milk”.',
      ],
    ],
    // Home Quay
    [
      [
        'A rescue net was cut down in strips for stretcher slings. Six names are sewn into the scraps.',
        'A hammock hangs from the drying hooks. Its occupant has gone out in stocking feet.',
        'Mae’s old tally is on the beam. Eleven torn nets in a day, paid at the rate for ten.',
      ],
      [
        'Six photographs have been peeled off the wall damp. A smiling mouth is still stuck there.',
        'A wet photograph is drying on a sock peg. Five neighbours on a roof, waving at the camera.',
        'The blackout cloth is gone. A row of tiny pinholes lets daylight into the old darkroom.',
      ],
      [
        'A beer mat in the flood line gives the post office’s new address.',
        'Someone slept with a mail sack under their head and a bar towel over their eyes.',
        'There’s a hatch between the public bar and the post office, just wide enough for a pint.',
      ],
      [
        'The stores issued every handle in the place. The last signature is a child’s careful cross.',
        'Under the loading hatch, someone’s laid a file within reach of a rolled-up coat.',
        'The handle patterns on the wall run from a carpenter’s file to a two-man saw.',
      ],
      [
        'Someone’s cut out a square of each old net to show the children how they were made.',
        'A salt-stiff jersey and one wet sleeve hang over the mending frame.',
        'A brass plate gives Net Loft rates per hundred meshes. The fine work paid double.',
      ],
      [
        'The last postal order was made out to the men raising the steps. It’s never been cashed.',
        'A red postman’s cape lies steaming on the boards above the tide mark.',
        'A little shutter at the foot of the Post Steps is worn smooth by hands reaching for parcels.',
      ],
      [
        'The last pitch went down to Home Quay in borrowed saucepans. A list records the damage.',
        'A bed of clean shavings has stuck to a patch of soft tar. Two clear heel prints.',
        'Black fingerprints rise up the Tar Shed wall to a high shelf marked “Good crockery”.',
      ],
    ],
    // Gull Flats
    [
      [
        'Ticket stubs have gone to pulp round the old waterline. A carrot top grows in the crack.',
        'A bright trail of carrot peel leads to two warm hollows in a heap of rushes.',
      ],
      [
        'A toll book ends with “Pass all boats free”. Ink has run down the rest of the page.',
        'A tide table in the toll keeper’s hand says “Wake me for the first boat”.',
      ],
      [
        'A thumb-sized hole was cut to watch the gull nests. The little shutter has rusted open.',
        'Fresh white down blows out of a pillow made from a folded toll notice.',
      ],
      [
        'The last ferry list has a separate column for hens. The pencil gave out at forty.',
        'A basket of hens left a circle in the straw. A pale brown egg is still warm.',
      ],
      [
        'The taps went first. Then someone pencilled a planting plan in the empty space.',
        'Wet boot marks lead out. The bath plug is keeping a little seed list from blowing away.',
        'Two iron feet and a clean oval in the lino show where the toll keeper’s bath stood.',
      ],
      [
        'Salt has set the whole catch of floats in one white block. The lines have been cut free.',
        'Two plover eggs drawn in chalk, with a fresh third one added in charcoal.',
        'White feathers line the old knot holes above the rack for the Plover Gut seine.',
      ],
      [
        'The station clock was carried out wrapped in a blanket. A dry circle stands out on the wall.',
        '“Call me for the early one.” Beside it a fresh sketch of a boat with wheels.',
        'The luggage hatch at the Old Halt still carries a surcharge for racing pigeons.',
      ],
    ],
    // Bottle Works
    [
      [
        'Green glass fused into a puddle when the furnace cooled. Boot marks lead out of it.',
        'A flask wrapped in a glassworker’s glove keeps a little soup hot.',
      ],
      [
        'A single stopper is all that’s left of a wedding order for six hundred bottles.',
        'Six bottle bottoms under a coat make an unlikely pillow. They’re still warm.',
      ],
      [
        'The apprentices carried the last wages downhill in jam jars. One lid is wedged in the drain.',
        'An exercise book lies open at a drawing of the flooded works. Green chalk all over the blanket.',
      ],
      [
        'Somebody tried boarding up with bottle crates. The nail heads have rotted through the wood.',
        'A windbreak of broken crates keeps the draught off a sleeping mat.',
      ],
      [
        'Only a fistful of blue chips escaped the last sweep.',
        'Tiny flakes of cobalt glitter in a fresh boot print.',
        'The walls of the crushing room are pitted with chips of a dozen colours.',
      ],
      [
        'A white drift covers the last barrow tracks to the wharf.',
        'A clean hollow in the white sand fits one curled-up body.',
        'A fine white powder still trickles out of the sand hopper over the siding.',
      ],
      [
        'The blackout log ends in a thumbprint of green glass.',
        'There’s a shaving mirror propped in the glow of a night light.',
        'A red bulb marked “Six” once told the shift when the furnace was drawing power.',
      ],
    ],
    // Jubilee Row
    [
      [
        'A little green crescent lies in the scuff marks where they rolled a barrel away.',
        'A paste of sand and green glass is drying on a borrowed pillowcase.',
        'A turner’s practice pieces hang above the hearth, each cylinder a little truer than the last.',
      ],
      [
        'A removals label gives the destination of a door. “Lookout Row. Keep dry.”',
        'A door lashed to two milk crates has a fresh sheet stretched across it.',
      ],
      [
        'Half the wallpaper went with the skirting. A new address is written on the bare plaster.',
        'Someone’s unrolled a strip of blue wallpaper to keep their bedding off the floor.',
      ],
      [
        'A tin bath was pushed through the window. Blue enamel still clings to both sides.',
        'Two blue bath towels hang like curtains round a little camp on the floor.',
      ],
      [
        'Four parallel scratches run down to the street. A little brass wheel is missing.',
        'Someone’s slept here with a roll of sheet music for a bolster.',
        'A piano teacher’s scales run round the hallway in bright, carefully spaced notes.',
      ],
      [
        'The neighbours took down a whole wall in panels. “Put back in this order.”',
        'Two sandwich wrappers sit on the sill, each folded into a tiny prefab bungalow.',
        'The kitchen came in one piece. The maker’s number is stamped into the draining board.',
      ],
      [
        'New tenants wired up one light for the whole lane. The cable’s long since gone.',
        'There’s a reading light in a tobacco tin above yesterday’s paper.',
        'A small plaque records the day the Gas Yard switched to electricity.',
      ],
    ],
    // Mill Wharf
    [
      [
        'A sack of wet flour set hard round a pair of small clogs. The heels are out.',
        'A line of flour marks the edge of a bedroll. Mouse tracks go straight across.',
      ],
      [
        'Empty bottles were once currency here. Someone’s tried to rub out a substantial debt.',
        'A bottle of change props up two wet boots. Len’s initials are on the cork.',
      ],
      [
        'The last bread order is for the men on the bank. A whole week of double shifts.',
        'A dozen rolls are cooling on a clean sack beside a folded blanket.',
      ],
      [
        'An old account gives the rate for grain lost overboard. Ducks have nested on it.',
        'A little pen made of driftwood holds a clutch of ducks’ eggs and one warm mitten.',
      ],
      [
        'The last loaf sold for two green bottles.',
        'Malt crumbs and the sweet smell of toast linger in a quilt.',
        'The bottom step has a brass shoe to save the stone from the baker’s trolley.',
      ],
      [
        'Rats chewed the spilled grain out of every fold of the net.',
        'A fine mesh keeps the rats off a sleeping bag. One corner’s newly patched.',
        'Iron rings on the dockside wall took the slings for lifting barley sacks.',
      ],
      [
        'The drive was stripped for a pump. A fan belt hangs stiff as a hoop.',
        'A warm motor casing has been used to dry a pair of children’s slippers.',
        'The screw that fed the flour chute has left a great spiral of grease on the wall.',
      ],
    ],
    // Bell Sands
    [
      [
        'Hundreds of round holes in the sand show where the beachcombers sieved for glass.',
        'A handful of glass lies beside a rolled blanket, sorted from dark to pale.',
      ],
      [
        '“Ruth, the green’s all gone.” It’s written on the back of a tide table.',
        'The sleeper here tried stringing glass on fishing line. Two knots still to tie.',
      ],
      [
        'The tide came in through a dog flap. A fringe of little shells marks how far it got.',
        'A dog has slept in a ring of shells. There’s wet sand on the blanket beside it.',
      ],
      [
        'Foghorn signals are scored in the wall. The last line reads “Bell gone”.',
        'A little bell on a line runs out from a bedroll to the wet edge of the sand.',
      ],
      [
        'A trawl cut to ribbons lies flat in the silt, still full of bright bottle ends.',
        'Someone’s wrapped their bare feet in trawl cloth. The torn ends are still damp.',
        'A chalk sketch shows the snag off Long Scar that cost three boats their gear.',
      ],
      [
        'The takings went with the tide. A green halfpenny has welded itself to the sill.',
        'Two wet pennies hold down a page of knots beside a low camp bed.',
        'Fish tallies on a beam give the old price per basket landed on the bar.',
      ],
      [
        'The cable’s gone. A hymn number is chalked in the dust.',
        'A little candle gutters in a buoy cap beside an open hymnal.',
        'A cutaway of the chapel buoy shows the bell and the battery boxed in underneath.',
      ],
    ],
    // The Incline
    [
      [
        'The winding rope went for mooring wire. Grey hairs of steel stick out of the cut end.',
        'A miner’s coat is drying inside out. Pea tendrils cling to the lining.',
      ],
      [
        'Someone made a rake out of the lamp hooks. The last two teeth broke off here.',
        'Black soil on a roll of flannel. A row of leek seedlings stands in lamp tins.',
      ],
      [
        'The pit club collected for the men on the bank. A rusty washer is stuck to the list.',
        'A collection tin of milk money hangs above three bedrolls. One coin’s still bright.',
      ],
      [
        'A grown man’s brass tally has been filed down to make a dog tag.',
        'There’s an allotment key on a lamp tally and a fresh bite out of a raw turnip.',
      ],
      [
        'The fitters left a spanner cast in the concrete that capped the shaft.',
        'A folded check shirt is spread over the cap to dry in the sun.',
        'A scale model of the cage at Drift No. 2 still rides on a thread of steel.',
      ],
      [
        'The coal sacks were slit for sandbags. Little black seams line the floor.',
        'A tea towel by a bed of sacks bears three sooty impressions of the same face.',
        'Each chute at Heapstead has a matching sack size stencilled on the wall.',
      ],
      [
        'The last trip up is logged as “All clear”. Someone has put a question mark beside it.',
        'The shift bell has been padded with a clean sock. Someone needed sleep.',
        'Two bells meant men on the winding cage, three for tubs. A diagram gives the rest.',
      ],
    ],
    // Pit Terrace
    [
      [
        'Mrs Price’s name is on a bill for one club hammer and a box of sticking plasters.',
        'A club hammer holds a blanket in place over a draughty hole.',
      ],
      [
        'There are two pipe holes in the wall, one still stuffed with a page of club minutes.',
        'A pipe through the wall carries just enough heat to dry a pair of socks.',
      ],
      [
        'A little paper chain of miners hangs brown and brittle above the tide line.',
        'Children have been cutting men out of paper. There are scissors marks in a quilt.',
      ],
      [
        'A pit pony’s shoe hangs on the wall upside down. The nail was borrowed for the bank.',
        'A horse blanket still smells of soap. Someone has sewn the two short ends together.',
      ],
      [
        'A line of brick dust cuts the club billiards results in half.',
        'The green baize makes an excellent blanket. A fresh nick shows where the pocket was.',
        'Half the club wall is a board of billiards champions. Three generations of Prices.',
      ],
      [
        'Old towels went to the fever ward. A safety pin is all that’s holding the rail up.',
        'One damp towel still has a black tide mark where a collar would sit.',
        'Blue footbaths are set into the tiled floor between the pit baths and the surgery.',
      ],
      [
        'The family took the brass knocker. A little black door lies underneath the green one.',
        'A clean mattress cover is pinned shut with a sprig of holly.',
        'The front room was a barber’s on payday. There’s still a strop fixed to the jamb.',
      ],
    ],
    // Coal Staith
    [
      [
        'An empty row of lockers was ferried uphill. Their numbers are still legible in the soot.',
        'A key on a length of twine hangs from the end of a damp sleeping bag.',
      ],
      [
        'Torn ration slips trail through the coal dust. The last few are for boatmen only.',
        'The corner of a ration slip is soaking through under a cup of tea.',
      ],
      [
        'Someone tried to count the loose coal by the sack. The tallies trail out of the door.',
        'Fresh boot prints in the slack stop at a clean patch just long enough for a man.',
      ],
      [
        'A driftwood sign says “Kit’s gone round the back”. A bird has nested in the letters.',
        '“Back when the tide turns.” Kit’s pencil is still balanced on the nail.',
      ],
      [
        'The last few drops of oil soaked through the delivery book.',
        'A borrowed oilskin hangs like a tent over a fresh bed of straw.',
        'The East Tip oil store once kept its barrels in a row of heavy iron cradles.',
      ],
      [
        'Someone spliced three torn slings into a ladder down to the water.',
        'A sling has been tied into a hammock. Coal grit sticks to a damp patch at the foot.',
        'Canvas screens hung here to keep dust off the men sewing cargo slings.',
      ],
      [
        'The weigh scales went by boat. A family’s luggage is the last entry, down to the ounce.',
        'There’s a small clean bundle on the scales. A shawl wrapped round a loaf.',
        'A brass hatch separates the weigh clerk’s office from a little tobacco shop.',
      ],
    ],
    // Black Wash
    [
      [
        'A bucket rusted through waiting for the sea coal. The black ring goes deep into the floor.',
        'A bucket brims with wet sea coal. A shirt hangs over it, sleeves tied shut.',
      ],
      [
        'The old tide marks have been crossed out and moved a foot up the wall.',
        'A fresh chalk mark labelled “My pillow” sits just above last night’s tide.',
      ],
      [
        'A run of broken boot soles ends with two cuts made to fit a child.',
        'A child’s boot lies on the mat inside a man’s. Water drips from both.',
      ],
      [
        'Somebody made a sieve out of a pram. One wheel is sunk to its hub in grit.',
        'The smell of hot tar rises from a patched sieve beside a bed of reeds.',
      ],
      [
        'Jack’s old net went to sift coal. The last few knots are worn to threads.',
        'A fresh net patch has been basted on with the same pink wool as a blanket.',
        'A slate shows how to set a net across the cut without fouling the ferry.',
      ],
      [
        'They emptied the bins to shore up the road. A fern grows out of the last of the slack.',
        'A neat pile of coal fines is drying in patty shapes beside a small fire scar.',
        'Each bin has a sliding iron lip to fill the sack with one pull.',
      ],
      [
        'The jet buttons washed out of a torn purse are set fast in the tar.',
        'A sleeper has been polishing jet on the knees of a pair of old trousers.',
        'The net maker marked the length of each strand in little black studs.',
      ],
    ],
    // Pump Wood
    [
      [
        'All the alarm clocks went to the pump crews. The nail for winding keys is bare.',
        'An alarm clock wrapped in a vest ticks under a crumpled blanket.',
      ],
      [
        'A dried eel skin curls round the mark for the highest flood.',
        'An eel skin is pegged out by two wet boots. They’re both for the left foot.',
      ],
      [
        'The pen ran dry halfway through a petition from the Square to stop pumping.',
        'Someone’s waited out a whole shift here, shading in squares on a pump chart.',
      ],
      [
        'A trail of red gasket ends leads to a child’s abandoned stamp collection.',
        'A child has made a little boat of gasket paper. The glue’s still soft.',
      ],
      [
        'They borrowed the bell wire to ring across the flooded drove.',
        'A runner’s whistle rests in a mug of hot water.',
        'A sign above the control panel asks drivers to sound twice at the bend.',
      ],
      [
        'Only the heels of the alder poles survive, cut flush for firewood.',
        'Alder shavings cushion a damp greatcoat.',
        'The water boards kept sluice handles here, with a rack for each drain.',
      ],
      [
        'Drain Four’s new valve went out on a raft. A sketch shows the lashings.',
        'A tracing of the valve lies across a pair of sleeping bags.',
        'The valve seat was turned in halves. Two great semicircles are still cut into the bench top.',
      ],
    ],
    // The Square
    [
      [
        'A fever notice peeled off with the paint. One clean corner says “All well”.',
        'A damp flannel lies across a saucer. Someone’s just changed the water.',
      ],
      [
        'Neighbours have taken the bedding up to the hall. A little thank you note is pinned to a nail.',
        'A laundry bundle has been opened to make a bed. Each sheet bears a stitched L.',
      ],
      [
        'The second surgery’s address is stamped on the last few appointment cards.',
        'A nurse’s cape hangs inside out over a folding cot. A race is circled in the paper.',
      ],
      [
        'The food rota ended after ten days. Someone cooked for thirty on the last one.',
        'Thirty bowls washed. The cook appears to have slept on the bread sacks.',
      ],
      [
        'The flagstones have been scrubbed white in rows six feet apart.',
        'A wireless earpiece and two betting slips lie on the last unmade bed.',
        'Parish dances paid for the sprung floor. It still gives a little when you walk.',
      ],
      [
        'The butter wrappers went for dressings. A pale gold rind sticks to the last one.',
        'A pat of butter is melting on a sickroom tray.',
        'A stone shelf kept the butter cool. The maker’s thistle stamp is cut into the edge.',
      ],
      [
        'A pair of slippers has hardened in the sun beneath a doctor’s chalk cross.',
        'A soft new slipper has been cut wide to fit a bandage.',
        'A tiny parlour off the walk was once a cobbler’s. Low down, there’s a child’s shoe last.',
      ],
    ],
    // Fen Sluice
    [
      [
        'The sluice crew carried the best china uphill. A chip of gilt remains in the mud.',
        'A gilt saucer holds the end of a bedtime candle.',
      ],
      [
        'The eel buyers have gone. A list of names has all but washed off a slate.',
        'Wet waders lie beneath a slate with a new price for eels.',
      ],
      [
        'A wedding photograph dried into the plaster. The bride’s still smiling.',
        'A roll of old wedding bunting makes a pillow fit for two.',
      ],
      [
        'A flood gauge was cut in half for a splint. You can still see the knife marks.',
        'A wet woollen sling is laid out over a folded copy of the sluice rules.',
      ],
      [
        'The lock keeper’s gone to higher ground. Both keys have left rust marks on the hook.',
        'A night watch rota doubles as a bookmark. The tea beside it’s still hot.',
        'A low window lets the keeper watch the lock gates without getting out of bed.',
      ],
      [
        'The last load of eels got out through a split seam. A silver trail dries on the boards.',
        'A little screen of fresh reeds shelters a sleeper from the flies.',
        'Wicker hoops hang in order of size along the old eel racks.',
      ],
      [
        'The bridge tickets went to patch a sail. Only the stubs are left.',
        'A new strip of tickets makes a draught seal round a bed of straw.',
        'Toll rates for wagons are still visible on the inside of the shutter.',
      ],
    ],
    // Reed Beds
    [
      [
        'A child’s football jersey has moulted into a nest of reeds.',
        'A clean jersey hangs from a peg. A feather’s stuck to the wet number.',
      ],
      [
        'The school bell went for a fog signal. Its rope hangs in the shape of a question mark.',
        'A bell rope has been coiled into a mat beneath two damp pillows.',
      ],
      [
        'Muddy fox prints run over a dry page of lapwing counts.',
        'A pencil has rolled off the open bird book into the fold of a sleeping bag.',
      ],
      [
        'Someone mapped the flooded pitches on a team sheet. The ink fades under a cloud of mildew.',
        'A wet linesman’s flag hangs above the neatest bed you’ve seen in weeks.',
      ],
      [
        'The sedge mats went to roof the school. A dry stack of offcuts crackles underfoot.',
        'A new sedge mat is half woven. Someone finished the bit they needed to sleep on.',
        'A row of wooden teeth held the sedge while the boatmen bound it for mats.',
      ],
      [
        'A long grey feather is all that remains of a nest in the old landing net.',
        'A heron’s footprint in wet mud lies neatly inside a bare human one.',
        'A scale on the wall shows the smallest fish you could legally land here.',
      ],
      [
        'Wind has stripped the last felt from the watching slit.',
        'A blanket with a slit for binoculars falls across an empty camp stool.',
        'Initials inked on the sill mark where each member of the school bird club sat.',
      ],
    ],
    // Anchor Works
    [
      [
        'A broken piano caster lies in a patch of hardened chain grease.',
        'Fresh chain grease on a white pillow. A piano tuner’s bill is tucked underneath.',
      ],
      [
        'The crane crew saved one link from the last chain. A name’s punched in each side.',
        'A pair of gloves on the bed smell of new chain oil.',
      ],
      [
        'The roster ends on the day the hooter came down. Nobody signed out.',
        'A pocket alarm in a tin amplifies the tick. There’s fresh sawdust in the blanket.',
      ],
      [
        'A strip of piano felt plugged the leak. Now it’s as hard as the iron round it.',
        'A strip of piano felt is freshly stitched to the inside of a work cap.',
      ],
      [
        'The proof weights went for ballast. Squares of clean floor show exactly how many.',
        'A new bed of shavings fills the gap where the proof weights stood.',
        'A chalk line marks where the men stood clear while the great chains were tested.',
      ],
      [
        'The smallest billets went to prop up houses. The big ones sank into the yard.',
        'A warm steel billet in a sack keeps the foot of a blanket dry.',
        'Billet sizes run along the wall in steel templates, each on its own hook.',
      ],
      [
        'Every hammer head was carried off. The cracked handles lie in a neat row.',
        'Fresh wedges have been knocked into a hammer head beside a bedroll.',
        'Hammer Lane made its own tools. A dozen small hammers carry the same maker’s star.',
      ],
    ],
    // Market Hill
    [
      [
        'Lot numbers are pasted on every last bit of woodwork, even the letter flap.',
        'A blanket ticketed “Sold” lies over a warm patch of carpet.',
      ],
      [
        'A faded auction slip describes a comfortable settee. “Comfortable” has been struck out.',
        'A spring pokes through the settee cover. Someone has put a sale catalogue over it.',
      ],
      [
        'The evacuation register gives the new address of every patient, dog and canary.',
        'A blue hospital blanket covers a birdcage. The little dish of seed is full.',
      ],
      [
        'A dark rectangle on the wall bears the auctioneer’s name in backwards gold letters.',
        'A gavel’s been wrapped in wool to stop it rolling off the bedside shelf.',
      ],
      [
        'Two men signed for the piano. Neither agreed to carry it down.',
        'Someone slept under a black piano cover. The inside is embroidered with the notes of a hymn.',
        'Old rent tickets divide the hall into stalls for butter, cloth and household goods.',
      ],
      [
        'A narrow trail of sequins leads out towards the chapel.',
        'A bright new sash hangs across a drying line above a mattress.',
        'The stairs have a brass strip at each end of a yard. The draper never had to fetch a rule.',
      ],
      [
        'The penny machines went for spares. A little painted horse lies on its side.',
        'A sailor’s cap full of pennies lies at the head of a makeshift bed.',
        'The old bar mirror shows every slot machine in the arcade from the publican’s end.',
      ],
    ],
    // Breakers Quay
    [
      [
        'A sketch of Nell’s ribs survives under the varnish. Only the red paint came off.',
        'Paint flakes on a wool blanket match the red under Nell’s tar.',
      ],
      [
        'The salvage register stops at the works hooter. Everyone wanted a piece.',
        'A brass mouthpiece props up a candle beside a bed of paper shavings.',
      ],
      [
        'Black figures on the wall divide the value of a boat between thirteen owners.',
        'A fresh fourteenth name sits below the figures. There’s a damp coat on the floor.',
      ],
      [
        'A bread knife snapped in the pitch. Somebody took the handle anyway.',
        'A trace of pitch on a clean collar. Someone’s been working all night.',
      ],
      [
        'The hooter came apart in three cuts. A ring of brass filings marks the last.',
        'Yellow filing dust rubs off a pair of rolled-up overalls.',
        'A shearing blade left tooth marks in the wall where the old dock press slipped.',
      ],
      [
        'The last herring smoked here left a black stripe high on the wall.',
        'Four little fish hang over a still-smoking fire pit.',
        'The hooks in the curing room line up with a row of vents blackened by oak smoke.',
      ],
      [
        'Fishing nets went to make a fence round the allotments. Only the floats remain.',
        'Fresh grass clippings have been stuffed into a sack for a pillow.',
        'The drying pins at Net Green have little enamel flags to show which boat had which line.',
      ],
    ],
    // Chain Bank
    [
      [
        'The tide has buried the first three rungs of a ladder tied to the wall.',
        'A new line in the sand shows how far a sleeper dragged a mat back from the tide.',
      ],
      [
        'A drift of red sand fills the heel of a boot nailed up as a joke.',
        'The boots on the sill are full of damp red grit. Two bare prints lead out.',
      ],
      [
        'A half-filled survey form is buried in sand to the word “Depth”.',
        'A notebook beside a sleeping mat records an inch of sand since supper.',
      ],
      [
        'No coins in the honesty box. It’s full of shingle all the way to the slot.',
        'A ten pence piece is drying on the cuff of a rolled-up jumper.',
      ],
      [
        'The last coble left a trail of splinters where the slip gave way.',
        'A folded sail smells of fresh paint and fried bread.',
        'An oak cradle for a flat-bottomed coble rests on two worn wooden rollers.',
      ],
      [
        'The last barrow of beach stone was tipped indoors to hold the wall.',
        'Red stones hold a canvas shelter tight against the wind.',
        'A tally cut into the door reckons a hundred cartloads of shingle per tide.',
      ],
      [
        'A ring of chain survives where the spit used to have a landing stage.',
        'A torn chart has been stitched into the oilcloth under a bed of reeds.',
        'Old sail numbers run across the beam in order of the race round Anchor Spit.',
      ],
    ],
    // Bleach Works
    [
      [
        'The safety film’s been cut to shreds. A tiny man with a clipboard is stuck to the floor.',
        'A loop of safety film blocks the light above a bedroll. A tiny man waves from each frame.',
      ],
      [
        'A little brass whistle hangs where the siren switch used to be.',
        'A whistle on a new cord lies within reach of a hollow in the bedding.',
      ],
      [
        'Three handprints on the exit plan, each a shade paler than the last.',
        'Fresh fingerprints in white powder mark a blanket folded over the exit sign.',
      ],
      [
        'The wash house sign has been turned round. On the back is a rough map of the way out.',
        'A wet shirt hangs over a scrap of map. The arrow underneath points inland.',
      ],
      [
        'A cut cable hangs above a line of white scale. The label says “Siren”.',
        'A coil of bell wire props up a sleeper’s mackintosh.',
        'A glass dial lit from behind showed how full the third tank was.',
      ],
      [
        'The shift badges were riveted to a strip of tin and left outside.',
        'A clean pair of goggles hangs by a patched groundsheet.',
        'A foot pump by the yard door tested the seals on the old respirators.',
      ],
      [
        'The sacks have rotted. White cubes keep the shape of every fold.',
        'Someone’s taken a bite of bread and left a perfect salty thumbprint.',
        'Lines on the pan store wall show how high the salt stood each winter.',
      ],
    ],
    // Chapel Lane
    [
      [
        'A music case dried shut. A paper corner sticking out says “For Val”.',
        'A fresh page of music is pinned up just high enough to read lying down.',
      ],
      [
        'A door with no hinges is propped here. There’s a child’s height in inches on one edge.',
        'A door lies flat under a warm quilt. Someone’s taken the knob off for comfort.',
      ],
      [
        'The choir’s cough mixture bottles have all been cut down for candle cups.',
        'A strip of cough sweets lies open on a folded choir gown.',
      ],
      [
        'A hymn sheet plugs a mouse hole. They’ve eaten their way through the first verse.',
        'A piece of cheese on a hymn sheet has tiny new teeth marks down one edge.',
      ],
      [
        'The vicar’s bell pull is missing. A label explains who borrowed it for a lifeline.',
        'A new pair of slippers points towards the bell rope.',
        'A hatch in the kitchen served the after-service teas. One penny extra for cake.',
      ],
      [
        'The hearing test went by boat to the Square. All that’s left is a single tuning fork.',
        'A little velvet cap lies on a camp bed, inside out and still damp.',
        'The school nurse painted a treble clef on every medicine glass.',
      ],
      [
        'The number plates have been taken down and bound together with a garter.',
        'A hot water bottle warms a pair of stockings under a patchwork quilt.',
        'The old alms rules ask residents to weed a bed of herbs and ring first bell in return for rent.',
      ],
    ],
    // Customs Cut
    [
      [
        'A trail of brown tobacco crumbs ends at a square of clean floor the size of a piano.',
        'One piano key holds down a page of music. The edge smells of tobacco.',
      ],
      [
        'Someone’s pasted a choir list over the old customs rates. Both are out of date.',
        'A new name on the choir list matches the initials sewn on a towel.',
      ],
      [
        'Confiscated goods went to the hall. A small parcel marked “Return” fell behind the door.',
        'A sailcloth parcel has opened out into a clean groundsheet.',
      ],
      [
        'A customs stamp has been used to cancel every other bar in a hymn.',
        'A felt stamp pad makes a tiny pillow for a porcelain doll.',
      ],
      [
        'The casks floated out through the loading door. Hoops of rust are all that’s left.',
        'A barrel stave with a new strap holds up a low shelter.',
        'Casks rolled over a line of scales here on their way into the excise shed.',
      ],
      [
        'A chalk line names the last step you could stand on with dry feet.',
        'A new chalk cross beside a wet pillow puts the tide one step higher.',
        'A recess by the front step took the customs officer’s heavy outdoor boots.',
      ],
      [
        'Tin after tin has gone. The tobacco smell has sunk into the wall.',
        'A reel of tape marked “Hymns” is drying on a coat. One loose end flutters in the draught.',
        'A heavy iron grille kept the duty-free goods separate from the shop stock.',
      ],
    ],
    // White Marsh
    [
      [
        'A case of piano parts arrived empty. The nail holes have all been used twice.',
        'A scrap of felt with teeth marks cushions a sleepy dog’s patch of floor.',
      ],
      [
        'A mosquito net’s been cut into strips for tying down the shutters.',
        'A freshly darned net hangs low over a rush mat. One gnat made it inside.',
      ],
      [
        'Fever figures in faint blue pencil cover the back of a customs notice.',
        'A damp cloth lies across the brow of a face drawn on a sack.',
      ],
      [
        'The marsh grass has grown through a pair of shoes left neatly side by side.',
        'A clean pair of dry shoes waits beside two pairs of muddy socks.',
      ],
      [
        'Salt has sealed the last fever flag round its pole.',
        'A yellow flag has been washed and spread out over a sleeping bag.',
        'Yellow flags were sewn here for the boats waiting off Ague Bank.',
      ],
      [
        'Both gate switches are jammed in the same position. A tiny nest fills the fuse box.',
        'A gate keeper’s coat lies over a pillow of spare cable.',
        'A blue and a red lever worked the inner and outer gates. Both show deep finger wear.',
      ],
      [
        'A revenue cutter’s pennant is slowly disappearing under salt crystals.',
        'A wet pennant drips blue onto an old sail used for bedding.',
        'The customs boats brought their sails here for a red stripe along the foot.',
      ],
    ],
    // Radio Wood
    [
      [
        'The last call sign was scratched into the mast as it came down. A rubbing hangs here.',
        'A mug has left a warm ring on a fresh list of call signs.',
        'A thumb has worn the paint off one spot on the tuning scale. You can just read “Pier”.',
      ],
      [
        'A forester’s bill for a second cutting of the same path is still pinned to the wall.',
        'Fresh pine chips catch in the lining of a coat rolled up as a pillow.',
      ],
      [
        'A reel of wire paid for the last cart out. A length of string holds its label.',
        'An aerial lead comes in under the door and ends beside a rolled blanket.',
      ],
      [
        'Two rings of crushed needles mark the feet of the last men to lower the mast.',
        'A bed of green needles smells sharp where someone turned over in the night.',
      ],
      [
        'A pencil note gives the cart height that brought the last cable down.',
        'A road crew’s lunch tin is cooling by an open map.',
        'The mast feed crossed the road here. A warning light hung low enough to touch.',
      ],
      [
        'A home-made aerial is all that’s left, bent to the shape of the missing roof.',
        'A pair of headphones lies on a camp bed. The foam’s still pressed flat.',
        'A signal chart inside the relay hut has a neat gap for the tea break.',
      ],
      [
        'The fire buckets went with the timber crew. Someone’s swept the floor with a pine branch.',
        'A fresh resin stain runs down a blanket hung out of the way of sparks.',
        'A line of bright axe shapes survives under the soot of an old forest fire.',
      ],
    ],
    // Lookout Row
    [
      [
        'A strip of old carbon paper carries the faint outline of a dress cut for Susan.',
        'A dress pattern lies across a bedroll. Someone has pinned a new hem.',
      ],
      [
        'A rubbing of a door frame has been sent to Jubilee Row. The envelope came back empty.',
        'A soft pencil and a few curls of wood lie in the hollow of a pillow.',
      ],
      [
        'A stack of empty bandage spools has been labelled “Return to dressmaker”.',
        'A fresh seam closes the wrist of a blue nurse’s coat on a camp bed.',
      ],
      [
        'A line of buttons leads to a window where a roll of cloth was passed out.',
        'A length of blue flannel is keeping the draught off a sleeping bag.',
      ],
      [
        'Only the little chimney for the beacon lamp is left on the sill.',
        'A cup of tea stands in the wind shadow of a folded chart.',
        'A narrow window gave the lookout a clear view of the hill beacon from the kitchen.',
      ],
      [
        'The last tallies on the wall count onion sets carried up from the pier.',
        'A new string of onions hangs over a dark blue blanket.',
        'Salt tracks run from the door to the only chair with a view of the lantern.',
      ],
      [
        'The gun carriage went for timber. Three brass screws sit in a mouse nest.',
        'Fresh brass dust glitters on a blanket rolled up by the wall.',
        'A little gear stamped with a broad arrow once turned the whole battery sight.',
      ],
    ],
    // East Pier
    [
      [
        'A locker tally made from a slice of onion has dried down to a little twist of paper.',
        'A pair of oilskins hangs over a crate of freshly lifted onions.',
      ],
      [
        'A lamp wick cut into lengths is labelled “One per house”. All the long ones went first.',
        'A lamp turned low lights a little circle of page and pillow.',
      ],
      [
        'A pair of letters is pinned here for the next keeper. Both have been opened and resealed.',
        'A damp postcard is curling up beside two mugs. The writing’s in pencil.',
      ],
      [
        'Two round stains on the wall show where they kept the spare lenses before the move.',
        'A lens cloth is spread over a mug to keep the moths out.',
      ],
      [
        'The last boat left its name on the slip in loose brass letters.',
        'A curl of brass lies beside an open sail bag with a blanket inside.',
        'The boat shed floor slopes straight into the stone grooves for the launching wheels.',
      ],
      [
        'The lamp oil account ends with a deduction for wear on the boards. Sid has appealed.',
        'A new chalk circle marks where to put the kettle. A pair of wet socks hangs above it.',
        'An old order on the wall asks the keeper to make the same round of the lantern every hour.',
      ],
      [
        'The café chairs went for kindling. A menu still offers all-day breakfasts until noon.',
        'A plate kept warm under a tea cosy sits by a sleeping bag.',
        'The brass rail up the café steps has two shallow cuts where the beer barrels clipped it.',
      ],
    ],
    // Seal Rock
    [
      [
        'A salt-stained postcard gives the spacing for onions. The figures have been argued over in red.',
        'There’s fresh red ink on the edge of a blanket and a new sum about onions.',
      ],
      [
        'A row of empty tins once caught the water for a vegetable bed. All have rusted through.',
        'A tin full of rainwater sits beside a neatly folded seed bag and a blanket.',
      ],
      [
        'The last weather log was posted in a bottle. A corkscrew hangs on the nail.',
        'A pencil rolls in the fold of an open weather log beside a thick wool coat.',
      ],
      [
        'A torn flag has been unpicked for thread, right back to the hem.',
        'A fresh red line of stitches closes a tear in a blue sleeping bag.',
      ],
      [
        'The last net was cut free with a bread knife. Strands of it are embedded in the sill.',
        'A torn sleeve is pinned to the edge of a bed with a fishhook.',
        'A pilot’s drawing shows the trick of taking a boat between two black rocks at the Teeth.',
      ],
      [
        'The dye tub has cracked open. A dark blue runnel leads down to the pool.',
        'A line of damp blue footprints curls round a little bed of dry sailcloth.',
        'Fine cotton nets were dyed here. The depth marks inside the tub are all different blues.',
      ],
      [
        'A strip of lead that held the cable down is bent into a little bird.',
        'The watcher’s tally lies under a warm mug. A wet feather marks the last line.',
        'A little hood over the signal light kept the beam off the nesting ledge.',
      ],
    ],
  ];

  function trace(seed, key, kind, phase) {
    const remote = key >= 200;
    const index = remote ? key - 200 : Number(key);
    const site = Math.floor(index / (remote ? 3 : 4));
    const address = remote ? 4 + (index % 3) : index % 4;
    const story = places[site][address];
    const district = site >> 2;
    const row = site % 4;
    // Keep neighbours distinct without consuming any of the terrain RNG.
    // Clinics occupy the same address in every town, so vary them by district.
    const offset = Coast.hash(seed ^ 0x5a17e);
    const position =
      kind === 'clinic' || kind === 'lab'
        ? district
        : kind === 'store' || kind === 'inn'
          ? district * 2 + (row === 2 ? 1 : 0)
          : kind === 'house'
            ? district * 4 + (row === 1 ? address : row)
            : index;
    const options = kind === 'works' ? yards[district] : marks[kind];
    return {
      before: story[2] ?? options[(offset + position) % options.length],
      after: phase === 'working' ? business[site >> 2] : story[phase === 'refuge' ? 1 : 0],
    };
  }
  return { trace };
})();
