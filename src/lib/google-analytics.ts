export function googleAnalyticsId() {
  const id = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID;
  return id && /^G-[A-Z0-9]+$/.test(id) ? id : undefined;
}
