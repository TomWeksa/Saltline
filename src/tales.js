// Keep settlement positions stable across seeds and existing saves.
// Each group of four includes a staffed quay with a live market greeting.
const Tales = {
  districts: ['Lampwick', 'Glasshaven', 'Cinder Ness', 'Eel Fen', 'Herringby', 'Lye Reach', 'Last Light'],

  intro: [
    'At high water the sea reaches right up Lampwick High Street. The double yellow lines reappear as the tide goes out.',
    'You’re Mae, a salvor at Home Quay. The net loft and the cottage just up the road are empty. There’s a fire on the quay and a market beside it.',
  ],

  sites: [
    ['Kiln Wood'],
    ['Ropewalk'],
    [
      'Home Quay',
      'Josie Finch',
      'Bring spare supplies here. I trade two basics for one, as often as you like.',
    ],
    ['Gull Flats'],
    ['Bottle Works'],
    ['Jubilee Row'],
    ['Mill Wharf', 'Len Firth', 'For a cell and a bottle of oil, bring me a polished glass pendant.'],
    ['Bell Sands'],
    ['The Incline'],
    ['Pit Terrace'],
    ['Coal Staith', 'Kit Price', 'Keep a tool for the road. You can trade the spare here.'],
    ['Black Wash'],
    ['Pump Wood'],
    ['The Square'],
    ['Fen Sluice', 'Dot Lake', 'Watch the tide at the flats. Pack enough food for the walk back.'],
    ['Reed Beds'],
    ['Anchor Works'],
    ['Market Hill'],
    [
      'Breakers Quay',
      'Arif Malik',
      'There’s a dinghy on the strand at Breakers Quay. Check the hull before you launch.',
    ],
    ['Chain Bank'],
    ['Bleach Works'],
    ['Chapel Lane'],
    ['Customs Cut', 'Val Dyer', 'If you’re heading through the mist, pack a filter and a spare mask.'],
    ['White Marsh'],
    ['Radio Wood'],
    ['Lookout Row'],
    [
      'East Pier',
      'Sid Coates',
      'Cold water takes your heat fast. Take waders if you’re going out on the flats.',
    ],
    ['Seal Rock'],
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
