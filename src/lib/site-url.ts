import "server-only";

type SiteUrlInput = {
  configuredUrl?: string;
  origin: string | null;
  host: string | null;
  forwardedProto: string | null;
  production: boolean;
};

function parseSiteUrl(value: string | null | undefined, production: boolean) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
    if (production && (url.protocol !== "https:" || hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "[::1]" || /^127\./.test(hostname))) return null;
    return new URL(url.origin);
  } catch { return null; }
}

export function resolveSiteUrl(input: SiteUrlInput): URL | null {
  const configured = parseSiteUrl(input.configuredUrl, input.production);
  if (configured) return configured;

  // Use the request authority, never an arbitrary Origin or forwarded host.
  const host = input.host?.trim().toLowerCase();
  if (!host || /[\s/@\\?#,]/.test(host)) return null;
  if (input.origin) {
    const origin = parseSiteUrl(input.origin, input.production);
    return origin?.host.toLowerCase() === host ? origin : null;
  }
  const protocol = input.production || input.forwardedProto === "https" ? "https" : "http";
  return parseSiteUrl(`${protocol}://${host}`, input.production);
}
