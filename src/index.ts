// Monkey patch tls.connect to remove ALPNProtocols for Cloudflare Workers compatibility
const tls = require('node:tls');
const originalTlsConnect = tls.connect;
tls.connect = function (options: any, ...args: any[]) {
  if (options && options.ALPNProtocols) {
    const { ALPNProtocols, ...cleanOptions } = options;
    return originalTlsConnect.call(this, cleanOptions, ...args);
  }
  return originalTlsConnect.call(this, options, ...args);
};

// Node.js compatible Timeout class for undici
class Timeout {
  #timer: number;
  #originalSetTimeout: typeof setTimeout;

  constructor(
    callback: (...args: unknown[]) => unknown,
    after: number = 1,
    args: unknown[] = [],
    originalSetTimeout: typeof setTimeout
  ) {
    this.#originalSetTimeout = originalSetTimeout;
    this.#timer = this.#originalSetTimeout(callback, after, ...args) as any;
  }

  unref() { return this; }
  ref() { return this; }
  hasRef() { return true; }
  refresh() { return this; }

  [Symbol.toPrimitive]() { return this.#timer; }
}

// Replace setTimeout with Node.js compatible version
const originalSetTimeout = globalThis.setTimeout.bind(globalThis);
globalThis.setTimeout = function (callback: any, delay?: number, ...args: any[]) {
  return new Timeout(callback, delay, args, originalSetTimeout);
} as any;

// Pre-initialize undici's llhttp WebAssembly module at startup
try {
  const clientH1 = require('undici/lib/dispatcher/client-h1');
  // Create mock client and socket objects
  const mockClient = {};
  const mockSocket = {};

  // Call connectH1 to trigger WebAssembly initialization
  await clientH1(mockClient, mockSocket);
} catch (e) {
  // This is intended to fail.
}

import { Pool, buildConnector } from 'undici'
export default {
  async tail(events: any) {
    console.log("Tail events: ", events);
  },
  async fetch(request: Request): Promise<Response> {
    const url = 'https://omdex-search-b36c23.es.us-east-1.aws.elastic.cloud:443'
    const connector = buildConnector({})
    const pool = new Pool(url, { connect: connector })
    const body = await pool.request({
      method: 'GET',
      path: '/',
    })
    return new Response("Hello World!");
  },
};
