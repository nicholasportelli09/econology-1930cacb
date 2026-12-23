/** Keep protected previews, staging aliases, and local development out of live metrics. */
export function isProductionAnalyticsHost(hostname: string): boolean {
  return hostname === "www.econology.app" || hostname === "econology.app";
}
export function analyticsEnabled(): boolean {
  return typeof window !== "undefined" && isProductionAnalyticsHost(window.location.hostname);
}
