// Classify a request by its User-Agent and headers.
// Returns { label, vendor, kind, flags } where kind is one of:
// ai-agent | ai-crawler | search-crawler | http-library | headless | browser | empty | unknown

const RULES = [
  // OpenAI
  [/ChatGPT-User/i, 'OpenAI', 'ai-agent', 'ChatGPT-User'],
  [/OAI-SearchBot/i, 'OpenAI', 'ai-crawler', 'OAI-SearchBot'],
  [/GPTBot/i, 'OpenAI', 'ai-crawler', 'GPTBot'],
  [/ChatGPT[ -]?Agent|OpenAI[ -]?Operator/i, 'OpenAI', 'ai-agent', 'ChatGPT Agent'],
  // Anthropic
  [/Claude-User/i, 'Anthropic', 'ai-agent', 'Claude-User'],
  [/Claude-SearchBot/i, 'Anthropic', 'ai-crawler', 'Claude-SearchBot'],
  [/ClaudeBot/i, 'Anthropic', 'ai-crawler', 'ClaudeBot'],
  [/Claude-Web|anthropic-ai/i, 'Anthropic', 'ai-crawler', 'Claude-Web'],
  [/Claude-Code|claude-cli/i, 'Anthropic', 'ai-agent', 'Claude Code'],
  // Perplexity
  [/Perplexity-User/i, 'Perplexity', 'ai-agent', 'Perplexity-User'],
  [/PerplexityBot/i, 'Perplexity', 'ai-crawler', 'PerplexityBot'],
  [/Comet/i, 'Perplexity', 'ai-agent', 'Comet browser'],
  // Google
  [/Google-Agent|Project ?Mariner/i, 'Google', 'ai-agent', 'Google agent'],
  [/Google-Extended|GoogleOther|Google-CloudVertexBot|Gemini/i, 'Google', 'ai-crawler', 'Google AI fetcher'],
  [/Google-Read-Aloud/i, 'Google', 'ai-agent', 'Google-Read-Aloud'],
  [/Googlebot|Google-InspectionTool|Storebot-Google|AdsBot-Google|Mediapartners-Google/i, 'Google', 'search-crawler', 'Googlebot'],
  // Others
  [/MistralAI-User/i, 'Mistral', 'ai-agent', 'MistralAI-User'],
  [/meta-externalagent|meta-externalfetcher|meta-webindexer/i, 'Meta', 'ai-crawler', 'Meta AI fetcher'],
  [/facebookexternalhit|facebookcatalog/i, 'Meta', 'search-crawler', 'facebookexternalhit'],
  [/Applebot-Extended|Applebot/i, 'Apple', 'ai-crawler', 'Applebot'],
  [/Amazonbot|NovaAct/i, 'Amazon', 'ai-crawler', 'Amazonbot'],
  [/Bytespider|TikTokSpider/i, 'ByteDance', 'ai-crawler', 'Bytespider'],
  [/DuckAssistBot/i, 'DuckDuckGo', 'ai-agent', 'DuckAssistBot'],
  [/YouBot/i, 'You.com', 'ai-crawler', 'YouBot'],
  [/cohere-ai|cohere-training/i, 'Cohere', 'ai-crawler', 'cohere-ai'],
  [/Manus/i, 'Manus', 'ai-agent', 'Manus'],
  [/Devin/i, 'Cognition', 'ai-agent', 'Devin'],
  [/Grok|xAI/i, 'xAI', 'ai-agent', 'Grok'],
  [/Firecrawl/i,'Firecrawl', 'ai-crawler', 'Firecrawl'],
  [/Jina|jina-reader/i, 'Jina', 'ai-crawler', 'Jina Reader'],
  [/Exabot|ExaBot|exa\.ai/i, 'Exa', 'ai-crawler', 'Exa'],
  [/Diffbot/i, 'Diffbot', 'ai-crawler', 'Diffbot'],
  [/Browserbase|Steel|Hyperbrowser|browser-use/i, 'Cloud browser', 'headless', 'Cloud browser'],
  [/bingbot|BingPreview|msnbot/i, 'Microsoft', 'search-crawler', 'Bingbot'],
  [/DuckDuckBot|YandexBot|Baiduspider|Slurp|SeznamBot|Petalbot|Applebot/i, 'Search', 'search-crawler', 'Search crawler'],
  [/Slackbot|Twitterbot|Discordbot|TelegramBot|WhatsApp|LinkedInBot|Iframely|Embedly/i, 'Link preview', 'search-crawler', 'Link preview bot'],
  // Automation and libraries
  [/HeadlessChrome/i, 'Automation', 'headless', 'HeadlessChrome'],
  [/Playwright|Puppeteer|Selenium|PhantomJS|Electron/i, 'Automation', 'headless', 'Automation framework'],
  [/python-requests|python-httpx|aiohttp|python-urllib|Python\//i, 'Library', 'http-library', 'Python HTTP'],
  [/axios|node-fetch|undici|got \(|^node$|Bun\//i, 'Library', 'http-library', 'Node HTTP'],
  [/Go-http-client/i, 'Library', 'http-library', 'Go HTTP'],
  [/^curl\//i, 'Library', 'http-library', 'curl'],
  [/Wget/i, 'Library', 'http-library', 'wget'],
  [/okhttp|Java\/|Apache-HttpClient|Dalvik/i, 'Library', 'http-library', 'Java HTTP'],
  [/Ruby|Faraday/i, 'Library', 'http-library', 'Ruby HTTP'],
  [/Scrapy|libwww-perl|PostmanRuntime|insomnia|HTTPie/i, 'Library', 'http-library', 'Tool/library'],
];

export function classify(ua, headers = {}) {
  const flags = [];
  if (headers['signature-agent']) flags.push(`signature-agent=${headers['signature-agent']}`);
  if (headers['signature'] || headers['signature-input']) flags.push('http-message-signature');
  if (headers['from']) flags.push(`from=${headers['from']}`);
  if (!headers['accept-language']) flags.push('no-accept-language');
  if (!headers['sec-fetch-mode']) flags.push('no-sec-fetch');
  if (headers['sec-ch-ua']) flags.push('client-hints');
  if (/HeadlessChrome/.test(headers['sec-ch-ua'] || '')) flags.push('headless-client-hint');
  if (headers['purpose'] || headers['sec-purpose']) flags.push(`purpose=${headers['purpose'] || headers['sec-purpose']}`);

  if (!ua) return { label: '(no user-agent)', vendor: '?', kind: 'empty', flags };
  for (const [re, vendor, kind, label] of RULES) {
    if (re.test(ua)) return { label, vendor, kind, flags };
  }
  // Signature-Agent with a browser UA is how some agents (e.g. ChatGPT agent) identify themselves.
  if (headers['signature-agent']) {
    return { label: `Signed agent (${headers['signature-agent']})`, vendor: 'Signed', kind: 'ai-agent', flags };
  }
  if (/Mozilla\/5\.0/.test(ua) && /(Chrome|Safari|Firefox|Edg)\//.test(ua)) {
    const b = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'Safari';
    const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '?';
    return { label: `${b} on ${os}`, vendor: 'Browser', kind: 'browser', flags };
  }
  return { label: ua.slice(0, 60), vendor: '?', kind: 'unknown', flags };
}
