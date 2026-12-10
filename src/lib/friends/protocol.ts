/**
 * Friends over Nostr: no server of our own. Public relays store small events; everything personal
 * is end-to-end encrypted (NIP-44) between two friends, so relays only see random-looking keys.
 *
 * - Identity: a random keypair per device. Its friend code is the first 50 bits of sha256(pubkey),
 *   so a code can be checked against the key it resolves to (nobody can hijack someone's code cheaply).
 * - Directory: kind 30078 event tagged `t=ardoise-<CODE>`, empty content: maps code -> pubkey.
 * - Request: kind 30078 tagged `p=<friend>`, `t=ardoise-req`, content encrypted {name}.
 * - Data: kind 30078, one per friend, `d` = hash of the pair's shared key (only the two can find it),
 *   content encrypted snapshot (name, average, lunch times…). Replaceable: each sync overwrites it.
 * Pure TS (no React Native imports) so it can be tested in Node.
 */
import './polyfill';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { finalizeEvent, generateSecretKey, getPublicKey, nip44, SimplePool, verifyEvent, type Event } from 'nostr-tools';

export const DEFAULT_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub'];
const KIND = 30078; // NIP-78: application-specific data (parameterized replaceable)
const APP = 'ardoise';
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I

export type Identity = { sk: string; pk: string };

/** Compact lesson for timetable sharing: start/end (ms), subject name, room, canceled, color, status. */
export type TtLesson = { s: number; e: number; n: string; r?: string; c?: 1; col?: string; st?: string };

export type Snapshot = {
  v: 1;
  name: string;
  emoji: string;
  /** overall average /20 of the current period, if shared */
  avg?: number;
  period?: string;
  grades?: number;
  /** best recent grade, if shared */
  best?: { subject: string; value: number };
  /** lunch breaks (ms timestamps) for the coming days, if shared */
  lunch?: { s: number; e: number }[];
  /** this week and next, if shared */
  tt?: TtLesson[];
  updated: number;
  removed?: boolean;
};

export function newIdentity(): Identity {
  const sk = generateSecretKey();
  return { sk: bytesToHex(sk), pk: getPublicKey(sk) };
}

export function friendCode(pk: string) {
  const h = sha256(hexToBytes(pk));
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const byte of h) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5 && out.length < 10) {
      out += ALPHABET[(acc >> (bits - 5)) & 31];
      bits -= 5;
    }
    if (out.length >= 10) break;
  }
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

/** Normalise user input ("abcde fghij", "ABCDE-FGHIJ") to the canonical code, or null. */
export function parseCode(input: string) {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[I1]/g, 'L');
  if (s.length !== 10 || [...s].some((ch) => !ALPHABET.includes(ch))) return null;
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

const convKey = (me: Identity, other: string) => nip44.v2.utils.getConversationKey(hexToBytes(me.sk), other);
const pairTag = (key: Uint8Array) => bytesToHex(sha256(new Uint8Array([...key, ...utf8ToBytes(`${APP}-data`)]))).slice(0, 32);
const reqTag = (other: string) => `${APP}-req-${bytesToHex(sha256(utf8ToBytes(other))).slice(0, 16)}`;

function sign(me: Identity, tags: string[][], content: string): Event {
  return finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags, content }, hexToBytes(me.sk));
}

export class FriendsNet {
  private pool = new SimplePool();
  constructor(private relays: string[] = DEFAULT_RELAYS) {}

  close() {
    this.pool.destroy();
  }

  /** Publish to all relays; succeeds if at least one accepted it. */
  private async publish(ev: Event) {
    const results = await Promise.allSettled(this.pool.publish(this.relays, ev));
    if (!results.some((r) => r.status === 'fulfilled')) {
      const why = results.map((r) => (r.status === 'rejected' ? String(r.reason) : '')).filter(Boolean)[0];
      throw new Error(`no relay accepted the event${why ? `: ${why}` : ''}`);
    }
  }

  private query(filter: Parameters<SimplePool['querySync']>[1]) {
    return this.pool.querySync(this.relays, filter, { maxWait: 6000 });
  }

  /** Make my friend code resolvable. */
  announce(me: Identity) {
    return this.publish(sign(me, [['d', `${APP}-id`], ['t', `${APP}-${friendCode(me.pk)}`]], ''));
  }

  /** Friend code -> pubkey, verified against the code. */
  async lookup(code: string): Promise<string | null> {
    const evs = await this.query({ kinds: [KIND], '#t': [`${APP}-${code}`] });
    const hit = evs.find((e) => verifyEvent(e) && friendCode(e.pubkey) === code);
    return hit?.pubkey ?? null;
  }

  /** Tell `other` that I added them (they see my name and can add me back in one tap). */
  sendRequest(me: Identity, other: string, name: string) {
    const content = nip44.v2.encrypt(JSON.stringify({ name, at: Date.now() }), convKey(me, other));
    return this.publish(sign(me, [['d', reqTag(other)], ['p', other], ['t', `${APP}-req`]], content));
  }

  /** People who added me: [{ pk, name }]. */
  async requests(me: Identity) {
    const evs = await this.query({ kinds: [KIND], '#p': [me.pk], '#t': [`${APP}-req`] });
    const out = new Map<string, { pk: string; name: string; at: number }>();
    for (const e of evs) {
      if (!verifyEvent(e)) continue;
      try {
        const d = JSON.parse(nip44.v2.decrypt(e.content, convKey(me, e.pubkey))) as { name?: string; at?: number };
        const prev = out.get(e.pubkey);
        if (!prev || (d.at ?? 0) > prev.at) out.set(e.pubkey, { pk: e.pubkey, name: String(d.name ?? '?').slice(0, 40), at: d.at ?? 0 });
      } catch {
        /* not for us / corrupted */
      }
    }
    return [...out.values()];
  }

  /** Overwrite my snapshot for one friend. */
  pushSnapshot(me: Identity, friend: string, snap: Snapshot) {
    const key = convKey(me, friend);
    return this.publish(sign(me, [['d', pairTag(key)]], nip44.v2.encrypt(JSON.stringify(snap), key)));
  }

  /** Latest snapshot a friend shared with me (null if they haven't added me back yet). */
  async pullSnapshot(me: Identity, friend: string): Promise<Snapshot | null> {
    const key = convKey(me, friend);
    const evs = await this.query({ kinds: [KIND], authors: [friend], '#d': [pairTag(key)] });
    const latest = evs.filter((e) => verifyEvent(e)).sort((a, b) => b.created_at - a.created_at)[0];
    if (!latest) return null;
    try {
      const s = JSON.parse(nip44.v2.decrypt(latest.content, key)) as Snapshot;
      return s.v === 1 ? s : null;
    } catch {
      return null;
    }
  }
}
