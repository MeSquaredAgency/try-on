import { HerSettings } from "@/components/HerSettings";

export default function SettingsPage() {
  // Her first name is a Vercel environment variable rather than code, because
  // this repository is public. This page is only served after the passcode.
  return <HerSettings herName={process.env.HER_NAME?.trim() ?? ""} />;
}
