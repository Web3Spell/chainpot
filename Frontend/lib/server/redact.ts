/**
 * Make a provider error safe to store or show: drop URLs (RPC/bundler/paymaster URLs carry API keys),
 * viem's "Request body:" dumps and version noise, and keep it short.
 */
export function redactSecrets(message: string, max = 300) {
  return message
    .replace(/^\s*(URL|Request body|Version):.*$/gim, "")
    .replace(/https?:\/\/[^\s"')]+/gi, (url) => {
      try {
        return `[${new URL(url).host}]`;
      } catch {
        return "[url]";
      }
    })
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, max);
}
