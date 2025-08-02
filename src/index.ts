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

import { Client } from "@elastic/elasticsearch";
const client = new Client({
  node: "http://localhost:9200",
  auth: {
    apiKey: "YmRiRWFKZ0JNNV9wbjU5dVo2UUU6ZmdoOEhLQTlYSzU3MTN2cTVYUFh4dw==",
  },
  serverMode: "serverless",
});

const HTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Elasticsearch Search</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; }
    .search-box { margin-bottom: 20px; }
    input[type="text"] { padding: 10px; width: 300px; font-size: 16px; }
    button { padding: 10px 20px; font-size: 16px; margin-left: 10px; }
    .results { margin-top: 20px; }
    .result-item { padding: 10px; border-bottom: 1px solid #eee; }
  </style>
</head>
<body>
  <h1>Search Composers</h1>
  <div class="search-box">
    <input type="text" id="searchInput" placeholder="Enter search query..." />
    <button onclick="search()">Search</button>
  </div>
  <div id="results" class="results"></div>

  <script>
    async function search() {
      const query = document.getElementById('searchInput').value;
      if (!query) return;

      const response = await fetch('/search?q=' + encodeURIComponent(query));
      const data = await response.json();
      
      const resultsDiv = document.getElementById('results');
      resultsDiv.innerHTML = '';
      
      if (data.hits && data.hits.hits) {
        resultsDiv.innerHTML = '<p><strong>Found ' + data.hits.total.value + ' results</strong></p>';
        data.hits.hits.forEach(hit => {
          const source = hit._source;
          const div = document.createElement('div');
          div.className = 'result-item';
          
          let html = '<h3>' + (source.name || 'Unknown') + '</h3>';
          
          if (source.abbreviated_name) {
            html += '<p><strong>Known as:</strong> ' + source.abbreviated_name + '</p>';
          }
          
          if (source.alternative_names) {
            html += '<p><strong>Alternative names:</strong> ' + source.alternative_names + '</p>';
          }
          
          if (source.birth_year || source.death_year) {
            html += '<p><strong>Years:</strong> ' + 
                    (source.birth_year || '?') + ' - ' + 
                    (source.death_year || 'present') + '</p>';
          }
          
          if (source.attributes && source.attributes.length > 0) {
            html += '<p><strong>Nationality:</strong> ' + 
                    source.attributes.map(attr => attr.label).join(', ') + '</p>';
          }
          
          // Show compositions count
          if (source.compositions_mtm_set && source.compositions_mtm_set.length > 0) {
            html += '<p><strong>Compositions:</strong> ' + source.compositions_mtm_set.length + ' works</p>';
          }
          
          // Show arrangements count
          if (source.arrangements_mtm_set && source.arrangements_mtm_set.length > 0) {
            html += '<p><strong>Arrangements:</strong> ' + source.arrangements_mtm_set.length + ' works</p>';
          }
          
          div.innerHTML = html;
          resultsDiv.appendChild(div);
        });
      } else {
        resultsDiv.innerHTML = '<p>No results found</p>';
      }
    }
    
    document.getElementById('searchInput').addEventListener('keypress', function(e) {
      if (e.key === 'Enter') search();
    });
  </script>
</body>
</html>
`;

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/search') {
      const q = url.searchParams.get("q");

      if (!q) {
        return new Response(JSON.stringify({ error: "Query parameter 'q' is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }

      const composer_query = {
        simple_query_string: {
          query: `${q}*`,
          fields: ["name", "abbreviated_name", "alternative_names"],
        },
      };

      try {
        const results = await client.search({
          index: "composer",
          query: composer_query,
        });

        return new Response(JSON.stringify(results), {
          headers: { "Content-Type": "application/json" }
        });
      } catch (error) {
        console.log(error);
        return new Response(JSON.stringify({ error: "Search failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    return new Response(HTML, {
      headers: { "Content-Type": "text/html" }
    });
  },
};
