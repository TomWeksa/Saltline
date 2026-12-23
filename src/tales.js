// Site numbers group towns by district and use. The third site
// in each group is a staffed quay. Its entry is the trader's own voice.
const Tales = {
  districts: ['Lampwick', 'Glasshaven', 'Cinder Ness', 'Eel Fen', 'Herringby', 'Lye Reach', 'Last Light'],

  intro: [
    'September 1987. Since the bank broke at Lampwick, the tide comes right up the high street. At low water you can still make out the double yellow lines.',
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
      'Dug a test pit by the slip with the bottom half of a biscuit tin. Found a ten pence piece dated 1986 under fourteen inches of shingle. Came home quite frightened.',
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
      'We laid a kitchen door across two trestles to make a cutting table. While the kettle boiled I stood it up against the wall. I’m exactly the height that someone called Susan was in July 1974.',
    ],
    [
      'East Pier',
      'Sid Coates',
      'I wore a hollow in the lantern house floor doing my rounds. They docked me two pounds for it when I gave up the keys.',
    ],
    [
      'Seal Rock',
      'Keeper’s private log',
      'Got a postcard from the new keeper at the other end of the county. He’s drawn a plan of his vegetable plot on the back. We’ve been arguing about the distance between rows of onions since 1962.',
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
