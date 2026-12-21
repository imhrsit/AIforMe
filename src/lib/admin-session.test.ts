import { describe, expect, it } from "vitest";

import { createSessionToken, passwordMatches, SESSION_TTL_MS, verifySessionToken } from "./admin-session";
import { isCronAuthorised } from "./secret";

const NOW = Date.UTC(2026, 11, 20);

describe("admin session", () => {
  it("accepts its own token until it expires", () => {
    const token = createSessionToken("hunter2", NOW);
    expect(verifySessionToken(token, "hunter2", NOW + 1000)).toBe(true);
    expect(verifySessionToken(token, "hunter2", NOW + SESSION_TTL_MS + 1)).toBe(false);
  });

  it("rejects tampering, another password, and missing config", () => {
    const token = createSessionToken("hunter2", NOW);
    const [v, exp, sig] = token.split(".");
    expect(verifySessionToken(`${v}.${Number(exp) + 999999}.${sig}`, "hunter2", NOW)).toBe(false);
    expect(verifySessionToken(token, "other", NOW)).toBe(false);
    expect(verifySessionToken(token, undefined, NOW)).toBe(false);
    expect(verifySessionToken("garbage", "hunter2", NOW)).toBe(false);
    expect(verifySessionToken(undefined, "hunter2", NOW)).toBe(false);
  });

  it("checks the password exactly and fails closed without one", () => {
    expect(passwordMatches("hunter2", "hunter2")).toBe(true);
    expect(passwordMatches("hunter", "hunter2")).toBe(false);
    expect(passwordMatches("", undefined)).toBe(false);
  });
});

describe("cron authorisation", () => {
  it("needs the exact bearer header and a configured secret", () => {
    expect(isCronAuthorised("Bearer s3cret-value-123456", "s3cret-value-123456")).toBe(true);
    expect(isCronAuthorised("Bearer wrong", "s3cret-value-123456")).toBe(false);
    expect(isCronAuthorised("s3cret-value-123456", "s3cret-value-123456")).toBe(false);
    expect(isCronAuthorised(null, "s3cret-value-123456")).toBe(false);
    expect(isCronAuthorised("Bearer ", undefined)).toBe(false);
    expect(isCronAuthorised("Bearer undefined", undefined)).toBe(false);
  });
});
