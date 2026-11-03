import { describe, expect, it } from "vitest";
import { isRevokedSession } from "./proxy";

describe("isRevokedSession", () => {
  it.each([
    { status: 403, code: "session_not_found" },
    { status: 401, code: "bad_jwt" },
    { code: "user_not_found" },
    { code: "refresh_token_not_found" },
  ])("treats %j as a dead session (sign the visitor out)", (error) => {
    expect(isRevokedSession(error)).toBe(true);
  });

  it.each([
    { status: 400, code: "session_missing" }, // simply not signed in
    { status: 500 }, // Auth server trouble must not sign anyone out
    { status: 0, code: "network_error" },
    { status: 429, code: "over_request_rate_limit" },
  ])("keeps the session for %j", (error) => {
    expect(isRevokedSession(error)).toBe(false);
  });
});
