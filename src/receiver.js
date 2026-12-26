'use strict';

// A five-by-seven dot matrix for the handset's clock. Keep the time as
// actual text as well so the display is readable without its artwork.
const radioDigits = [
  [14, 17, 19, 21, 25, 17, 14],
  [4, 12, 4, 4, 4, 4, 14],
  [14, 17, 1, 2, 4, 8, 31],
  [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2],
  [31, 16, 16, 30, 1, 1, 30],
  [14, 16, 16, 30, 17, 17, 14],
  [31, 1, 2, 4, 8, 8, 8],
  [14, 17, 17, 14, 17, 17, 14],
  [14, 17, 17, 15, 1, 1, 14],
].map((rows) =>
  rows
    .map((bits, y) => {
      let path = '';
      for (let x = 0; x < 5; x++)
        if (bits & (16 >> x)) path += 'M' + x * 3 + ' ' + y * 3 + 'h2.65v2.65h-2.65z';
      return path;
    })
    .join('')
);

function radioClock(time) {
  const clock = clockTime(time);
  const pixels = [0, 1, 3, 4]
    .map(
      (index, i) =>
        '<path transform="translate(' + [0, 18, 45, 63][i] + ' 0)" d="' + radioDigits[clock[index]] + '"/>'
    )
    .join('');
  return (
    '<time class="oled-clock"><span>' +
    clock +
    '</span>' +
    '<svg aria-hidden="true" viewBox="0 0 78 21">' +
    pixels +
    '<path d="M37.5 4h3v3h-3zM37.5 14h3v3h-3z"/></svg></time>'
  );
}

function radioHud(reading) {
  const panel = $('#radio-hud');
  panel.hidden = reading.source !== 'radio';
  if (panel.hidden) {
    panel.replaceChildren();
    panel.removeAttribute('data-a');
    panel.removeAttribute('aria-label');
    return;
  }
  const battery = Stock.cellPercent({ cellCharge: G.radio().battery });
  const inbox = G.unread(),
    latest = inbox[0];
  const count = inbox.length + ' unread';
  // Previewing the envelope never acknowledges a packet. Opening the full
  // handset marks only that packet read, even if a later message was sent.
  panel.dataset.a = latest ? 'readPacket:' + S.messages.indexOf(latest) : 'radio';
  panel.classList.toggle('has-mail', !!latest);
  panel.classList.toggle('low-cell', battery < 12);
  panel.setAttribute(
    'aria-label',
    'Open radio · ' +
      clockTime(S.t) +
      ' · Battery ' +
      pct(battery) +
      ' · ' +
      count +
      (latest ? ' · ' + latest.from + ' · ' + latest.copy : '')
  );
  panel.innerHTML =
    '<span class="oled-top">' +
    radioClock(S.t) +
    '<span class="oled-channel">CH 08</span>' +
    '<span class="oled-charge">' +
    pct(battery) +
    '<i><b style="width:' +
    battery +
    '%"></b></i></span></span>' +
    '<span class="oled-inbox">' +
    svg('mail') +
    '<strong>' +
    count +
    '</strong>' +
    (latest ? '<span dir="auto">' + escapedText(latest.from) + '</span>' : '') +
    '</span>' +
    (latest ? '<span class="oled-message" dir="auto">' + escapedText(latest.copy) + '</span>' : '');
}
