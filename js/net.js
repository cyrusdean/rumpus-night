// Phones and host talk through free public message relays (MQTT over secure WebSocket).
// Everything is sent through every relay at once and de-duplicated, so losing one relay is harmless.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const te = new TextEncoder(), td = new TextDecoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const rid = (n = 10) => hex(crypto.getRandomValues(new Uint8Array(n))).slice(0, n);
export class Link {
  constructor(code, role, onMsg, onStatus) {
    Object.assign(this, { code, role, onMsg, onStatus, seen: new Set(), clients: [], dead: false });
    this.ready = this.open();
  }
  async open() {
    const q = new URLSearchParams(location.search);
    if (q.get('net') === 'local') {
      this.bc = new BroadcastChannel('rumpus-' + this.code);
      this.bc.onmessage = e => { if (e.data.to === this.role) this.onMsg(e.data.m); };
      this.onStatus?.(1); return;
    }
    const id = hex(await crypto.subtle.digest('SHA-256', te.encode('rumpus-night/room/' + this.code))).slice(0, 24);
    const raw = await crypto.subtle.digest('SHA-256', te.encode('rumpus-night/key/' + this.code));
    this.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (this.dead) return;
    const base = `rumpusnight/1/${id}/`;
    this.out = base + (this.role === 'host' ? 'down' : 'up'); this.in = base + (this.role === 'host' ? 'up' : 'down');
    this.clients = RELAYS.map((u, i) => {
      const c = mqtt.connect(u, { clientId: 'rn' + rid(16), clean: true, reconnectPeriod: i === 2 ? 15000 : 1500, connectTimeout: 8000, keepalive: 20, queueQoSZero: false });
      c.on('connect', () => { c.subscribe(this.in, () => this.stat(true)); this.stat(); });
      c.on('close', () => this.stat()); c.on('error', () => { });
      c.on('message', (_, p) => this.recv(p));
      return c;
    });
  }
  stat(fresh) { this.onStatus?.(this.up(), fresh); }
  up() { return this.bc ? 1 : this.clients.filter(c => c.connected).length; }
  async recv(p) {
    try {
      const b = new Uint8Array(p);
      const m = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12))));
      if (this.seen.has(m.i)) return;
      this.seen.add(m.i); if (this.seen.size > 600) this.seen = new Set([...this.seen].slice(-300));
      this.onMsg(m.b);
    } catch { /* not ours */ }
  }
  async send(body) {
    if (this.bc) return this.bc.postMessage({ to: this.role === 'host' ? 'player' : 'host', m: body });
    if (!this.key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, te.encode(JSON.stringify({ i: rid(12), b: body }))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12);
    for (const m of this.clients) if (m.connected) m.publish(this.out, out, { qos: 0 });
  }
  kick() { for (const c of this.clients) { try { c.reconnect(); } catch { } } } // after a phone wakes up, sockets may be silently dead
  close() { this.dead = true; this.bc?.close(); this.clients.forEach(c => c.end(true)); }
}
