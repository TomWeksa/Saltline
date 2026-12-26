'use strict';

const { Coast, Stock } = require('./model');

function crewPacket(g, c, context) {
  const target = context?.peers.find((p) => p.id === c.to && p.id !== context.sender.id);
  if (!target) return g.fail('That survivor is offline.');
  const set = g.radio();
  const device = g.terminal();
  if (!device) return g.fail('Carry a working phone or laptop to transmit.');
  const cost = Stock.chargeCost(set, 4);
  if (set.battery < cost) return g.fail('Recharge your handset.');
  const copy = typeof c.body === 'string' ? c.body.trim() : '';
  if (!copy || copy.length > 160) return g.fail('Write a message of 1 to 160 characters.');
  const route = g.crewLink(target);
  if (!route) return g.fail('No link. Both handsets need power and a route through the mesh.');
  const parent = g.s.messages.find((m) => m.id === c.parent && m.channel === 'crew' && m.peer === target.id);
  if (c.parent != null && !parent) return g.fail('The original message is no longer available.');
  const hop = route.hop;
  const sender = context.sender;
  const sent = g.remember({ name: target.name, hop }, 'crew', copy, null, true, parent?.id);
  sent.from = sender.name;
  sent.peer = target.id;
  // Local message sequences differ. Link the reply to the recipient's
  // copy only when that copy still exists in their own 40-packet log.
  context.deliver(target.id, (recipient) => {
    const quoted = parent && recipient.s.messages.find((m) => m.id === parent.remote && m.peer === sender.id);
    const received = recipient.remember({ name: sender.name, hop }, 'crew', copy, null, false, quoted?.id);
    received.to = target.name;
    received.peer = sender.id;
    received.remote = sent.id;
    sent.remote = received.id;
    recipient.emit('radio', 'Channel 08 · ' + sender.name + ' · Open radio to read');
  });
  g.spendTransmission(set, device, cost);
  g.emit('radio');
  return true;
}

function radio(g, c, context) {
  if (c.action === 'recharge') {
    if (c.p == null) {
      if (g.radio()?.battery >= 100) return g.fail('Your handset is fully charged.');
    } else {
      if (!Number.isInteger(c.p) || c.p < 0 || c.p >= g.world.ground.length || !g.visible(c.p)) return false;
      if (g.get(c.p)?.powerUntil > g.s.t + 9 * 1440) return g.fail('That repeater is already charged.');
    }
    return g.recharge(c.p ?? null);
  }
  if (!g.radio()?.battery) return g.fail('You need a powered transceiver.');
  switch (c.action) {
    case 'listen':
      g.s.stationDirectory = true;
      g.listen(false);
      return true;
    case 'read': {
      const packet = g.s.messages.find((m) => m.id === c.id);
      if (!packet) return false;
      g.s.stationDirectory = true;
      g.readMessage(packet);
      return true;
    }
    case 'crew':
      return crewPacket(g, c, context);
    case 'request':
      if (!['trade', 'report', 'weather', 'roads', 'delivery', 'farm', 'dispatch'].includes(c.channel)) return false;
      return g.packet(c.channel, c.key);
    case 'write': {
      if (c.parent == null) return g.packet('message', c.key, c.body);
      const index = g.s.messages.findIndex((m) => m.id === c.parent && m.channel !== 'crew');
      if (index < 0) return g.fail('The original message is no longer available.');
      return g.reply(index, c.body);
    }
    default:
      return false;
  }
}

radio.range = (g) => g.handsetRange();

module.exports = radio;
