import { Studio } from "@/components/Studio";

export default function Home() {
  // Her first name is a Vercel environment variable rather than code, because
  // this repository is public. This page is only served after the passcode.
  return <Studio herName={process.env.HER_NAME?.trim() ?? ""} />;
}
