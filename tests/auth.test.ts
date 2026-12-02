import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkPasscode, createSessionValue, safeEqual, verifySessionValue } from "@/lib/auth";

describe("auth", () => {
  beforeEach(() => {
    process.env.APP_PASSCODE = "correct horse";
    process.env.SESSION_SECRET = "s3cret";
  });
  afterEach(() => {
    delete process.env.APP_PASSCODE;
    delete process.env.SESSION_SECRET;
  });

  it("checks the passcode", () => {
    expect(checkPasscode("correct horse")).toBe(true);
    expect(checkPasscode(" correct horse ")).toBe(true);
    expect(checkPasscode("wrong")).toBe(false);
    expect(checkPasscode("")).toBe(false);
  });

  it("round-trips a session and rejects tampering", async () => {
    const value = await createSessionValue();
    expect(await verifySessionValue(value)).toBe(true);
    const [exp, sig] = value.split(".");
    expect(await verifySessionValue(`${Number(exp) + 1}.${sig}`)).toBe(false);
    expect(await verifySessionValue(`${exp}.${sig.slice(0, -2)}xx`)).toBe(false);
    expect(await verifySessionValue("garbage")).toBe(false);
    expect(await verifySessionValue(undefined)).toBe(false);
  });

  it("expires sessions", async () => {
    const value = await createSessionValue(Date.now() - 200 * 24 * 3600 * 1000);
    expect(await verifySessionValue(value)).toBe(false);
  });

  it("invalidates sessions when the passcode changes", async () => {
    const value = await createSessionValue();
    process.env.APP_PASSCODE = "new passcode";
    expect(await verifySessionValue(value)).toBe(false);
  });

  it("accepts APP_PASSWORD as an alias for APP_PASSCODE", async () => {
    delete process.env.APP_PASSCODE;
    process.env.APP_PASSWORD = "alias pass";
    try {
      expect(checkPasscode("alias pass")).toBe(true);
      expect(await verifySessionValue(await createSessionValue())).toBe(true);
    } finally {
      delete process.env.APP_PASSWORD;
    }
  });

  it("safeEqual compares exactly", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
