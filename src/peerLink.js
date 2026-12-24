'use strict';

// WebRTC signalling stays between the two people pairing. No world state,
// passwords or survivor keys go in the link. Wait for gathering to finish
// because there is no signalling server to carry additional candidates.
const PeerLink = (() => {
  const tag = 'saltline1.';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  function encode(data) {
    let binary = '';
    for (const n of data) binary += String.fromCharCode(n);
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  }
  function decode(value) {
    return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  }
  async function transform(data, stream) {
    const chunks = [];
    const reader = new Blob([data]).stream().pipeThrough(stream).getReader();
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 65536) {
        await reader.cancel();
        throw Error('The pairing text is too long.');
      }
      chunks.push(value);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  }
  async function pack(description) {
    const plain = encoder.encode(JSON.stringify({ type: description.type, sdp: description.sdp }));
    if (typeof CompressionStream === 'function')
      return tag + 'z' + encode(await transform(plain, new CompressionStream('gzip')));
    return tag + 't' + encode(plain);
  }
  async function unpack(text, type) {
    const code = text.trim().split('#').at(-1);
    if (!code.startsWith(tag) || !['z', 't'].includes(code[tag.length]) || code.length > 65536)
      throw Error('Paste the full Saltline pairing text.');
    try {
      const data = decode(code.slice(tag.length + 1));
      const plain = code[tag.length] === 'z' ? await transform(data, new DecompressionStream('gzip')) : data;
      const desc = JSON.parse(decoder.decode(plain));
      if (
        desc.type === type &&
        typeof desc.sdp === 'string' &&
        /^m=application /m.test(desc.sdp) &&
        !/^m=(audio|video) /m.test(desc.sdp)
      )
        return { type, sdp: desc.sdp };
    } catch {}
    throw Error(
      type === 'offer'
        ? 'Use a fresh invitation from the host.'
        : 'Use the reply from the person you invited.'
    );
  }
  function create({ onOpen, onClose, onRequest, iceServers = [] }) {
    const pc = new RTCPeerConnection({ iceServers });
    let dc,
      ended = false,
      seq = 0,
      chunks = [],
      length = 0,
      chain = Promise.resolve(),
      out = [],
      pendingBytes = 0;
    const pending = new Map();
    function close() {
      if (ended) return;
      ended = true;
      for (const wait of pending.values()) {
        clearTimeout(wait.timeout);
        wait.reject(Object.assign(Error('The browser host disconnected.'), { status: 410 }));
      }
      pending.clear();
      out = [];
      chunks = [];
      dc?.close();
      pc.close();
      onClose?.();
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') close();
    };
    function drain() {
      if (!dc || dc.readyState !== 'open') return;
      while (out.length && dc.bufferedAmount < 256 * 1024) {
        const packet = out.shift();
        pendingBytes -= packet.byteLength;
        dc.send(packet);
      }
    }
    // An ordered, reliable data channel carries one stream of short binary
    // frames. Large initial maps are split beneath the negotiated limit.
    function transmit(value) {
      if (ended || dc?.readyState !== 'open') throw Error('Connection closed.');
      const data = encoder.encode(JSON.stringify(value));
      if (data.length + pendingBytes > 32 * 1024 * 1024) {
        close();
        return;
      }
      for (let i = 0; i < data.length; i += 12000) {
        const part = data.subarray(i, i + 12000);
        const frame = new Uint8Array(part.length + 1);
        frame[0] = i + part.length === data.length ? 1 : 0;
        frame.set(part, 1);
        out.push(frame);
        pendingBytes += frame.length;
      }
      drain();
    }
    async function dispatch(packet) {
      if (ended) return;
      const { id, route, body } = packet;
      if (!Number.isSafeInteger(id)) return close();
      if (onRequest) {
        try {
          const reply = await onRequest(route, body);
          if (!ended) transmit({ id, reply });
        } catch (err) {
          if (!ended)
            transmit({
              id,
              error: err.status ? err.message : 'Could not apply that request.',
              status: err.status || 400,
            });
        }
      } else {
        const wait = pending.get(id);
        if (!wait) return;
        clearTimeout(wait.timeout);
        pending.delete(id);
        if (packet.error) wait.reject(Object.assign(Error(packet.error), { status: packet.status || 400 }));
        else wait.resolve(packet.reply);
      }
    }
    function attach(channel) {
      if (dc || channel.label !== 'saltline') {
        channel.close();
        return;
      }
      dc = channel;
      dc.binaryType = 'arraybuffer';
      dc.bufferedAmountLowThreshold = 65536;
      dc.onbufferedamountlow = drain;
      dc.onclose = dc.onerror = close;
      dc.onmessage = (event) => {
        const frame = new Uint8Array(event.data);
        length += frame.length - 1;
        if (
          frame[0] > 1 ||
          frame.length < 2 ||
          frame.length > 12001 ||
          length > (onRequest ? 16384 : 32 * 1024 * 1024)
        )
          return close();
        chunks.push(frame.subarray(1));
        if (!frame[0]) return;
        const payload = new Uint8Array(length);
        let i = 0;
        for (const part of chunks) {
          payload.set(part, i);
          i += part.byteLength;
        }
        length = 0;
        chunks = [];
        chain = chain.then(() => dispatch(JSON.parse(decoder.decode(payload)))).catch(close);
      };
      let opened = false;
      function ready() {
        if (!opened && !ended) {
          opened = true;
          onOpen?.();
        }
      }
      dc.onopen = ready;
      if (dc.readyState === 'open') queueMicrotask(ready);
    }
    if (onRequest) attach(pc.createDataChannel('saltline'));
    else pc.ondatachannel = (e) => attach(e.channel);
    async function local(desc) {
      await pc.setLocalDescription(desc);
      if (pc.iceGatheringState !== 'complete')
        await new Promise((resolve) => {
          const finish = () => {
            clearTimeout(timeout);
            pc.onicegatheringstatechange = null;
            resolve();
          };
          const timeout = setTimeout(finish, 8000);
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') finish();
          };
        });
      if (ended) throw Error('Pairing cancelled.');
      if (!pc.localDescription.sdp.includes('a=candidate:'))
        throw Error('No local route was found. Try the laptop server.');
      return pack(pc.localDescription);
    }
    return {
      close,
      get open() {
        return !ended && dc?.readyState === 'open';
      },
      async offer() {
        return local(await pc.createOffer());
      },
      async answer(code) {
        await pc.setRemoteDescription(await unpack(code, 'offer'));
        return local(await pc.createAnswer());
      },
      async accept(code) {
        await pc.setRemoteDescription(await unpack(code, 'answer'));
      },
      request(route, body) {
        return new Promise((resolve, reject) => {
          const id = ++seq;
          const timeout = setTimeout(() => {
            pending.delete(id);
            reject(Error('Waiting for browser host.'));
          }, 10000);
          pending.set(id, { resolve, reject, timeout });
          try {
            transmit({ id, route, body });
          } catch (err) {
            clearTimeout(timeout);
            pending.delete(id);
            reject(err);
          }
        });
      },
    };
  }
  return { tag, create, pack, unpack, encode };
})();
