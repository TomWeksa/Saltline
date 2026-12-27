// The counter and the portrait use the same pose. In a 48px frame the tile
// centre falls at (24, 33), with room above it for a hat or a lifted tool.
const Locals = (() => {
  'use strict';
  const cache = new Map();
  const ink = '#0d1a23',
    cream = '#fff3ce',
    brass = '#f7b54a',
    mint = '#85ffcb';
  const paint = {
    '#': ink,
    w: cream,
    y: brass,
    Y: '#ffe992',
    r: '#842f31',
    R: '#d94b36',
    O: '#ff8651',
    k: '#24313a',
    v: '#536b71',
    V: '#98afa9',
    C: '#d0dfcc',
    a: '#753d28',
    A: '#be733a',
    B: '#f7b569',
    g: '#135a58',
    G: '#41a69a',
    L: mint,
    b: '#36486b',
    P: '#7191b0',
  };
  // Skin in four values, two hair colours, then coat and enamel.
  const crew = {
    trader: {
      colours: ['#44272b', '#925239', '#d78350', '#ffbb76', '#10121c', '#1d2130', '#32384a', '#535d72'],
      head: [
        '......#######.....',
        '....##VPTTTtt##...',
        '...#VPTTttttttH#..',
        '..#PTTttttHHtttH#.',
        '.#PTttHHHHHhtttH#.',
        '.#TttHhhhhhhHtttH#',
        '#PTtHhhhhhhhhHttH#',
        '#TtHhhhhhhhhhhHtH#',
        '#TtHhdddhhdddhHtH#',
        '#ttHhsw#dsw#dhHtH#',
        '#ttHhdssSFssdhHtH#',
        '#tHHhddsSSsdhhHtH#',
        '#tHhHtttttHHhhHtH#',
        '#HhHHTTTttttHHhHH#',
        '.#HhttHHHHtttthH#.',
        '..#HHhhtttHHhhH#..',
        '...###HHhhhh###...',
        '......######......',
      ],
    },
    diner: {
      colours: ['#753934', '#b56040', '#eb965f', '#ffc989', '#694039', '#bfc0a7', '#166661', '#4db5a2'],
      head: [
        '....####...###..',
        '...#ORRO###ROO#.',
        '..#RwwRRRRwRR#..',
        '.#RRRRwRRRRRRR#.',
        '.#wRRRRRRwwRRw#.',
        '#HHHHhhHHHRRRrh#',
        '#HhhHsSSshHHHhh#',
        '#hhSSFFFFSSshhh#',
        '#hSShhSSShhSshh#',
        '#hsSSSSSSSSSshh#',
        '#ssSw#SFSw#Ssss#',
        '#dssS#SFSs#Sssd#',
        '.#yssSFsdSSsdy#.',
        '.#YdSSSSSSSsdY#.',
        '..##Sdrwwrdss#..',
        '....#sSSSSsd#...',
        '.....#dssd##....',
        '......####......',
      ],
    },
    net: {
      colours: ['#532e2d', '#874638', '#b86b45', '#e6a16a', '#20202a', '#5e514e', '#313152', '#7675ac'],
      head: [
        '.....#####......',
        '..###HHhhh###...',
        '.#HhHhhHhhhhH#..',
        '.#hhhHhhhhhhh#..',
        '#hHhhsssSsshhh#.',
        '#hhsSFFFFFShhH#.',
        '#hSSSSSSSSSshh#.',
        '#hShhhSSShhSsh#.',
        '#hssssSSSssssh#.',
        '##kkkkkSkkkkkk##',
        '#bkw#SkFkL#SkbP#',
        '#Pks#SkFks#skPb#',
        '#bkkkkksdkkkkbb#',
        '.##sShhhhhSs###.',
        '...#hhSssshh#...',
        '...#hHhddhhh#...',
        '....#HHhhHh#....',
        '.....######.....',
      ],
    },
    mill: {
      colours: ['#8a4030', '#d78050', '#f4ae77', '#ffdb9e', '#692f22', '#bd5725', '#772832', '#ce4936'],
      head: [
        '.....######.....',
        '...##GGLGGG##...',
        '..#GGLGGGGggg#..',
        '.#LGGGGgggggg#..',
        '.#GGgggggggggg#.',
        '##gggLLLLLLLLL##',
        '#Hh###########g#',
        '#HHhhssSSSsshh#.',
        '#HhSSFFFFFSSsh#.',
        '#hhShhSSSShhsh#.',
        '#sSSSSSSSSSSssh#',
        '#dsSw#SFSw#SsdH#',
        '#HhsS#SFSs#Sshh#',
        '#hhsdSssdSdsshH#',
        '.#HhSSSSSSSshHh#',
        '.#hhSsRrrSsshh#.',
        '..#HhsSSSSsdhH#.',
        '..#hh#dddd#hh#..',
      ],
    },
    power: {
      colours: ['#71382e', '#a75d3c', '#d78951', '#f9bb80', '#58443a', '#d8cfab', '#293b55', '#587390'],
      head: [
        '.....######.....',
        '...##yYYyyy##...',
        '..#yYYwyYYyyA#..',
        '.#yYYyyAYyyyAA#.',
        '.#YYyyyAYyyyAA#.',
        '.#yAAAyAyAAyAA#.',
        '#YYYYYYYYYYYYyy#',
        '#yyyyyAAAAAAAAA#',
        '.#HhsssssSssHh#.',
        '.#HSFFFSSSSsHh#.',
        '.#shhhSSShhhsH#.',
        '#sssSssSSssSsss#',
        '#dsSw#SFSw#Sssd#',
        '.#sdsSSFsSSdss#.',
        '..#sSHHddHHss#..',
        '..#hHHHHHHHHh#..',
        '..#HhhsddshHh#..',
        '...#dsSSSSsd#...',
        '....########....',
      ],
    },
    hospital: {
      colours: ['#63322e', '#974b36', '#c7754b', '#efab73', '#25202b', '#685252', '#8ca9a9', '#e6efdb'],
      head: [
        '..........####..',
        '....######hHHh#.',
        '..##HHhhhHhhhh#.',
        '.#HHhhhhhhhhhh#.',
        '.#hhhhhhHhhhh#..',
        '#HHhhhhssHhhhh#.',
        '#hhhhhsSSsHHhh#.',
        '#hhhsFFFFSshHh#.',
        '#hsShhSSShhSsh#.',
        '#hSSSSSSSSSSsh#.',
        '#svvvvvSvvvvvss#',
        '#svw#SvFvw#Svdd#',
        '.#vs#SvFvs#Svy#.',
        '.#yvvvSsdvvvsY#.',
        '..#sSSSSSSSsd#..',
        '...#SSrrrSSs#...',
        '....#sSSSsd#....',
        '.....######.....',
      ],
    },
    rescue: {
      colours: ['#683227', '#a4583e', '#db8755', '#f8b881', '#623623', '#aa683c', '#922d27', '#ed5431'],
      head: [
        '......####......',
        '.....#YYYy#.....',
        '...##yyyyy##....',
        '..#OORORORRO#...',
        '.#ORORORORORR#..',
        '.#RrRrRrRrRrR#..',
        '#rrr######rrrr#.',
        '#OO#VCwwCV#ORR#.',
        '#RR#kwYYVk#RRr#.',
        '.#Hh######hhH#..',
        '.#hsSFFFSSSsh#..',
        '.#shhhSSShhhs#..',
        '#ssSw#SFSw#Ssss#',
        '#dhss#SFss#sshH#',
        '.#hhSSssdSShhH#.',
        '.#hHhhHHhhhHHh#.',
        '..#hHHsddsHHh#..',
        '...#hHHHHhHh#...',
        '....#hHHHhh#....',
        '.....######.....',
      ],
    },
  };
  function brush(c, id) {
    const [d, s, S, F, h, H, t, T] = crew[id].colours;
    const palette = { ...paint, d, s, S, F, h, H, t, T };
    function box(x, y, w, height, colour) {
      c.fillStyle = palette[colour] || colour;
      c.fillRect(x, y, w, height);
    }
    function stamp(x, y, rows) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] !== '.') box(x + i, y + j, 1, 1, row[i]);
      });
    }
    return { box, stamp };
  }

  function resident({ box, stamp }, id, frame) {
    const lift = frame >= 7 && frame < 16 ? 1 : 0;
    box(13, 22, 21, 12, '#');
    box(15, 20, 17, 4, '#');
    box(14, 23, 19, 8, 't');
    box(16, 21, 15, 7, 'T');
    box(14, 23, 3, 4, 'T');
    box(20, 20, 7, 4, 'd');
    box(21, 21, 5, 3, 's');
    box(22, 23, 3, 1, 'S');
    switch (id) {
      case 'diner':
        stamp(17, 21, [
          '.ww.......Cw.',
          '.ww.......Cw.',
          '.ww.......Cw.',
          '.wwwwwwwwwww.',
          '.CwwwwwwwwwC.',
          '.CwwRRwwwwwC.',
          '.CwwwwwwwwwC.',
        ]);
        break;
      case 'net':
        stamp(16, 21, [
          '.PPb.......bPP.',
          '..Pkb.....bkP..',
          '...kbbbbbbbk...',
          '...kwkkkkkwk...',
          '....CkkkkkC....',
          '....CkkkkkC....',
          '....CkkkkkC....',
        ]);
        break;
      case 'mill':
        for (let i = 15; i < 32; i += 5) box(i, 23, 2, 6, 'r');
        box(14, 25, 18, 2, 'r');
        for (const x of [18, 26]) {
          box(x, 21, 3, 9, 'k');
          box(x + 1, 21, 1, 7, 'A');
          box(x + 1, 24, 1, 1, 'Y');
        }
        stamp(27, 20, ['hHHh', 'hHh.', '.hHh', '.hHh', '.gg.', '.HH.', '..h.']);
        break;
      case 'power':
        for (const x of [16, 28]) {
          box(x, 22, 4, 7, 'O');
          box(x + 1, 22, 2, 7, 'Y');
        }
        box(14, 26, 19, 2, 'C');
        box(22, 22, 3, 8, 'k');
        box(23, 23, 1, 7, 'V');
        break;
      case 'hospital':
        stamp(16, 21, [
          '.wk.........kw.',
          '.wkgg.....ggkw.',
          '.wkgggggggggkw.',
          '.wwkgggGgggkww.',
          '.wwkgggGgggkww.',
          '.wwwkkgggkkwww.',
          '.wwwwwkkkwwwww.',
          '.wwwwwwkwwwwww.',
          '.wwwwwkCkwwwww.',
        ]);
        break;
      case 'rescue':
        box(15, 22, 17, 4, 'y');
        box(17, 25, 13, 4, 'b');
        for (const x of [18, 27]) {
          box(x, 21, 3, 9, 'k');
          box(x, 25, 3, 2, 'V');
        }
        box(23, 23, 1, 6, 'Y');
        break;
    }
    const head = crew[id].head;
    stamp(15, 22 - head.length - lift, head);
    if (frame === 23) {
      const y = id === 'diner' || id === 'net' || id === 'rescue' ? 14 : 15;
      const left = id === 'net' || id === 'hospital' ? 18 : 19;
      for (const x of [left, 24]) {
        box(x, y, 2, 1, 's');
        box(x, y + 1, 2, 1, 'd');
      }
    }
  }

  function counter({ box, stamp }, id, online) {
    box(8, 38, 34, 8, '#0b17294d');
    box(10, 40, 29, 5, '#06132281');
    box(9, 29, 30, 15, '#');
    box(8, 29, 32, 9, '#');
    box(9, 30, 30, 5, id === 'mill' ? 'B' : 'C');
    box(9, 30, 30, 1, id === 'mill' ? 'A' : 'V');
    box(9, 35, 30, 2, 'v');
    box(9, 35, 28, 1, id === 'mill' ? 'A' : 'w');
    box(10, 38, 28, 5, 't');
    box(11, 38, 25, 3, 'T');
    switch (id) {
      case 'diner':
        for (let i = 10; i < 38; i += 4) {
          box(i, 38, 2, 2, 'R');
          box(i + 2, 40, 2, 2, 'R');
          box(i, 40, 2, 2, 'w');
          box(i + 2, 38, 2, 2, 'w');
        }
        break;
      case 'mill':
        box(10, 38, 28, 5, 'A');
        box(11, 40, 12, 1, 'a');
        stamp(28, 35, [
          '########',
          '#VVvvvv#',
          '..#vV#..',
          '..#vV#..',
          '..#kv#..',
          '.######.',
          '...#V#..',
          '...###..',
        ]);
        break;
      case 'rescue':
        stamp(12, 36, [
          '..yyyy..',
          '.yY..yy.',
          'yY.yy.yy',
          'y.y..y.y',
          'y.y..y.y',
          'yy.yy.yy',
          '.yy..yy.',
          '..yyyy..',
        ]);
        box(24, 39, 10, 2, 'w');
        break;
      case 'hospital':
        box(11, 38, 24, 4, 'C');
        box(21, 36, 6, 7, 'w');
        box(23, 37, 2, 5, 'R');
        box(21, 38, 6, 2, 'R');
        break;
      case 'net':
      case 'power':
        for (let x = 11; x < 36; x += 5) {
          box(x, 38, 4, 4, 'k');
          box(x + 1, 39, 2, 1, online ? 'L' : 'R');
          box(x + 1, 41, 2, 1, 'v');
        }
        break;
    }
    if (id !== 'net' && id !== 'power' && id !== 'diner') {
      box(34, 38, 4, 4, 'k');
      box(35, 39, 2, 2, online ? 'L' : 'O');
    }
  }

  function monitor({ box, stamp }, x, y, online, frame) {
    box(x, y, 13, 10, '#');
    box(x + 1, y - 1, 11, 10, '#');
    box(x + 1, y, 11, 8, 'V');
    box(x + 1, y, 10, 7, 'w');
    box(x + 2, y + 1, 9, 6, online ? '#0f4940' : 'k');
    box(x + 2, y + 8, 8, 1, 'v');
    stamp(x + 2, y + 10, ['..#VV#..', '########', 'VvvvvvvV']);
    if (online) {
      box(x + 3, y + 2, 6, 1, 'G');
      box(x + 3, y + 4, 2 + (frame % 4), 1, 'L');
      box(x + 3, y + 5, 2, 1, 'G');
      box(x + 10, y + 8, 1, 1, 'L');
    } else box(x + 10, y + 8, 1, 1, 'R');
  }

  function work(b, id, present, online, frame) {
    const { box, stamp } = b;
    const swing = Math.round(1.5 + 1.5 * Math.sin((frame * Math.PI) / 6));
    const x = 14 + swing,
      y = 29 - Number(swing === 2);
    switch (id) {
      case 'diner':
        stamp(23, 29, ['..######..', '.VCwwwwCV.', 'CwAAByyBwC', 'CwBBBBBBwC', '.VCwwwwCV.', '..vvvvvv..']);
        stamp(31, 27, ['######..', '#aaaa###', '#wwwwC.#', '#wCwwC##', '#wCwwC#.', '.#####..']);
        if (present) {
          stamp(x - 3, y - 8, [
            '.##..##.',
            '#VC##VC#',
            '#vCvvCv#',
            '#VVVVVv#',
            '.##VV##.',
            '..#kk#..',
            '..#kk#..',
            '..#kk#..',
            '..#kk#..',
          ]);
          for (let i = 0; i < 7; i++) {
            const curl = Math.round(Math.sin((frame * Math.PI) / 6 + i * 0.8));
            box(34 + curl, 26 - i, 2, 1, i < 4 ? '#fffadaad' : '#fffad961');
          }
        }
        break;
      case 'net':
        monitor(b, 27, 20, online, frame);
        stamp(13, 30, ['#############', '#VCVCVCVCVCV#', '#vVvVvVvVvVv#', '#vvVCCCCVvvv#', '#############']);
        break;
      case 'mill':
        stamp(22, 28, [
          '.###############',
          '.#BBBBBAABBBBBB#',
          '.#AAABBBBBBBBAA#',
          '.#aAAAAAAaAAAAA#',
          '..##############',
        ]);
        if (present)
          stamp(x + 1, 26, ['aaaa........', 'a..a########', 'a..aCCCCCCC#', 'aaaaVvVvVv#.', '....#.#.#...']);
        break;
      case 'power':
        stamp(26, 23, [
          '.###########.',
          '#VVVVVVVVVvv#',
          '#v#wwwwwww#v#',
          '#v#wRwwwwG#v#',
          '#v#wwwwwww#v#',
          '#v#wwwwwww#v#',
          '#v#########v#',
          '#vkkkkkkkkkv#',
          '#vkkkVVVkkkv#',
          '#############',
        ]);
        for (let i = 0; i < 4; i++) box(32 + (online ? 1 : -1) * Math.round(i * 0.8), 28 - i, 1, 1, 'k');
        box(28, 31, 2, 1, online ? 'L' : 'R');
        if (present)
          stamp(x - 2, y - 8, [
            '##..##',
            '#V..v#',
            '#VCCv#',
            '#VCvv#',
            '.####.',
            '.#Cv#.',
            '.#Cv#.',
            '.#Cv#.',
            '.#Cv#.',
          ]);
        break;
      case 'hospital':
        stamp(16, 29, [
          '.aaaaaaaaaaa.',
          '.aCwwVVVwwwa.',
          '.awwwwwwwwwa.',
          '.awvvvvvwwwa.',
          '.awwvvvwwwwa.',
          '.aaaaaaaaaaa.',
        ]);
        stamp(30, 23, [
          '..####...',
          '..#ww#...',
          '.######..',
          '.#ABBA#..',
          '.#wwww#..',
          '.#wRRw#..',
          '.#RRRR#..',
          '.#wRRw#..',
          '.#wwww#..',
          '.#aAAa#..',
          '.######..',
        ]);
        if (present) stamp(x + 2, y - 4, ['y....', '.b...', '..b..', '..b..', '...b.', '...b.', '....#']);
        break;
      case 'rescue':
        stamp(16, 28, [
          'wCCCCwCCCCwCCCCw',
          'wCggCwCgCCwGGCCw',
          'wggggwggCCwCGGCw',
          'wggCCwCgCCwCCGCw',
          'wCGrCwCrrrwCrrCw',
          'wCCCrwrCCCwrCCCw',
          'wCCCCwCCCCwCCCCw',
        ]);
        stamp(32, 19, [
          '....#..',
          '....#..',
          '....#..',
          '....#..',
          '#######',
          '#kVCVk#',
          '#kvvvk#',
          '#kkkkk#',
          '#kVVVk#',
          '#kkkkk#',
          '#kVVVk#',
          '#kkkkk#',
          '#######',
        ]);
        if (online && swing > 0) box(33, 23, 1, 1, 'L');
        if (present) stamp(x + 3, y - 2, ['.####.', '#ywwy#', '#wwRw#', '#wPww#', '#ywwy#', '.####.']);
        break;
    }
    if (present) {
      box(13, 27, x - 9, 5, '#');
      box(14, 27, x - 10, 3, 'T');
      box(14, 30, x - 10, 1, 't');
      stamp(x, y - 1, ['.####.', '#FSSS#', '#sSSs#', '.dddd.']);
      if (id !== 'net' && id !== 'power') stamp(25, 29, ['.###.', '#FSS#', '#ssd#', '.###.']);
    } else {
      // A small striped sign folds out on the empty side of the counter.
      stamp(10, 24, [
        '.###########.',
        '#BBBBBBBBBBB#',
        '#arrrrrrrrra#',
        '#arwwwwwwwra#',
        '#arwwwwwwwra#',
        '#arrrrrrrrra#',
        '#aaaaaaaaaaa#',
        '#a#.......#a#',
      ]);
    }
  }

  function frameImage(key, render) {
    if (cache.has(key)) return cache.get(key);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    render(cv.getContext('2d'));
    cache.set(key, cv);
    return cv;
  }

  // Lift one boot in transit. At rest the radio rises with his breath.
  function trader(c, u, v, time, step) {
    const frame = Math.floor(time * 6) % 24;
    const lift = step ? 1 : Number(frame >= 7 && frame < 16);
    const glint = frame === 18 || frame === 20;
    const image = frameImage(['trader', lift, glint, step].join('/'), (ctx) => {
      const { box, stamp } = brush(ctx, 'trader');
      box(12, 39, 24, 5, '#0611194d');
      box(14, 40, 20, 3, '#06111961');
      const boots = [
        '..######..######..',
        '..#tHHh#..#tHHh#..',
        '..#TtHh#..#TtHh#..',
        '..#kHHh#..#kHHh#..',
        '..#aAAa#..#aAAa#..',
        '.#ttHHh#..#ttHHh#.',
        '#vTtHHh#..#vTttHh#',
        '#ttHHhh#..#ttHHhh#',
        '########..########',
      ];
      stamp(15, step < 0 ? 31 : 33, boots.map((row) => row.slice(0, 8)));
      stamp(25, step > 0 ? 31 : 33, boots.map((row) => row.slice(10)));
      // Waxed coat and cross-body strap.
      stamp(12, 18 - lift, [
        '.....##############.....',
        '...##TttttHHHHHtTAA##...',
        '..#PTttHHHHHHHtABAttT#..',
        '.#PTtttttHHHHtABAhttTT#.',
        '.#TttHHtttHHtABAhHHttt#.',
        '#TttHHhttHhtABAhHHhHttH#',
        '#TtHHhhtTtABBAhHtHhHttH#',
        '#ttHHhhttABYAhHttHhHttH#',
        '#tHHhhhtABAhtHHttHhhHtH#',
        '#HHhhhtABAhtHHHttHhhHHH#',
        '#TttthABAhtHhHHttHhhttT#',
        '#HHhhHhhTttHhHHttHhhHHh#',
        '#hTthHhtTttHhHHttHhhTth#',
        '.#Hhh#htTttHhHHtttH#hh#.',
        '..###HttTttHhHHtttHH##..',
        '...#HtttttHhhHHHtttHH#..',
        '..#HttHHHHh##hhHHHttH#..',
        '..#########..#########..',
      ]);
      stamp(15, 4 - lift, crew.trader.head);
      stamp(11, 27 - lift, [
        '.##########.',
        '#ABBAAAAAAa#',
        '#AAaaaaaaAa#',
        '#aaaaYYaaaa#',
        '#haaaByaaah#',
        '#A###aa###a#',
        '#AaAAaaAAaa#',
        '#aaaaaaaadh#',
        '.##########.',
      ]);
      // The aerial clears the hood so the set reads even at a distance.
      box(35, 11 - lift, 2, 10, '#');
      box(35, 11 - lift, 1, 8, 'v');
      stamp(29, 19 - lift, [
        '.###..##.',
        '.#v#..#k.',
        '#########',
        '#Vvvvvvk#',
        '#TgLLLgk#',
        '#TGLLLGk#',
        '#Tgggggk#',
        '#kVkkVkk#',
        '#kkkkkkk#',
        '#THTTTtH#',
        '.#HHHHh#.',
        '..#####..',
      ]);
      if (glint) {
        box(31, 22 - lift, 1, 1, 'L');
        box(32, 23 - lift, 3, 1, 'w');
      }
    });
    c.drawImage(image, Math.round(u) - 24, Math.round(v) - 33);
  }

  function fitting(c, k, u, v, powered) {
    const image = frameImage(k + (powered ? '-on' : ''), (ctx) => {
      const b = brush(ctx, 'net'),
        { box, stamp } = b;
      if (k === 'terminal') {
        counter(b, 'net', powered);
        monitor(b, 12, 16, powered, 0);
        monitor(b, 25, 16, powered, 3);
        for (const x of [12, 25])
          stamp(x, 30, ['###########', '#VCVCVCVCV#', '#vVvVvVvVv#', '#vvVCCCVvv#', '###########']);
      } else {
        box(9, 34, 32, 10, '#06152270');
        for (let row = 0; row < 3; row++)
          for (let i = 0; i < 3 - row; i++) {
            const x = 9 + i * 10 + row * 5,
              y = 34 - 7 * row;
            box(x, y - 8, 10, 13, '#');
            box(x + 1, y - 7, 8, 12, 'a');
            box(x + 2, y - 7, 2, 9, 'A');
            box(x + 6, y - 7, 1, 8, 'A');
            stamp(x, y, [
              '..######..',
              '.#ABBBBA#.',
              '#ABwwBBBA#',
              '#BBBAAABB#',
              '#BBAABABB#',
              '#BBABAABB#',
              '#BBBAAABA#',
              '.#ABBBAa#.',
              '..######..',
            ]);
          }
      }
    });
    c.drawImage(image, u - 24, v - 33);
  }

  // The ridge set bolts to the left of Kit's desk. The weather mast and
  // the handheld set on the right are independent of the supply run.
  function ridgeSet({ box, stamp }, frame) {
    box(9, 5, 4, 25, '#');
    box(10, 6, 1, 22, 'C');
    box(11, 6, 1, 22, 'v');
    for (const y of [10, 17]) {
      box(3, y, 12, 3, '#');
      box(4, y + 1, 10, 1, 'V');
      stamp(3, y - 3, ['###', '#w#', '#V#', '#V#']);
      box(9, y, 4, 2, 'R');
      box(10, y, 1, 2, 'O');
    }
    stamp(6, 22, ['.#######.', '#Vvvvvvv#', '#vkgggkv#', '#vkLLGkv#', '#vkkkkkv#', '#vyyyyyv#', '#########']);
    stamp(8, 2, ['.####.', '#gGGg#', '#gGGg#', '######']);
    // The existing pose clock pauses at frame six under reduced motion.
    const pulse = 0.5 + 0.5 * Math.cos((frame * Math.PI) / 6);
    box(5, 0, 12, 8, 'rgba(66,255,161,' + (0.04 + 0.1 * pulse) + ')');
    box(7, 1, 8, 6, 'rgba(88,255,176,' + (0.08 + 0.25 * pulse) + ')');
    box(9, 3, 4, 2, '#45ed96');
    box(10, 3, 2, 2, 'rgba(249,255,222,' + pulse + ')');
  }

  function draw(c, id, u, v, present, online, t, ridge = false) {
    // One blink per four seconds. Freeze with eyes open in reduced motion.
    const frame = present || online ? Math.floor(t * 6) % 24 : 0;
    const key = [id, present, online, frame, ridge].join('/');
    const image = frameImage(key, (ctx) => {
      const b = brush(ctx, id);
      if (ridge) ridgeSet(b, frame);
      if (present) resident(b, id, frame);
      counter(b, id, online);
      work(b, id, present, online, frame);
    });
    c.drawImage(image, u - 24, v - 33);
  }

  function portrait(canvas, id, present, online, t = 1) {
    canvas.width = canvas.height = 48;
    const c = canvas.getContext('2d'),
      { box } = brush(c, id);
    box(0, 0, 48, 48, 'k');
    for (let i = 0; i < 48; i += 8) {
      box(i, 0, 7, 30, 't');
      box(i, 0, 1, 30, '#fff9db37');
    }
    box(0, 0, 48, 48, '#08192472');
    for (const x of [1, 35]) {
      box(x, 5, 12, 17, '#');
      box(x + 1, 6, 10, 15, online ? '#e9aa60' : '#517280');
      box(x + 1, 6, 10, 5, online ? '#ffdb87' : '#749ca3');
      box(x + 5, 6, 2, 15, 'k');
      box(x, 12, 12, 1, 'k');
      box(x, 22, 12, 1, 'V');
    }
    box(0, 27, 48, 2, 'v');
    box(0, 29, 48, 2, '#');
    draw(c, id, 24, 33, present, online, t);
  }

  return { draw, portrait, fitting, trader };
})();
