import { describe, expect, it } from "vitest";
import { isRevokedSession, signInPathFor } from "./proxy";

describe("signInPathFor", () => {
  it("sends personal pages to sign-in and keeps the way back", () => {
    expect(signInPathFor("/collection", "")).toBe("/auth/sign-in?next=%2Fcollection");
    expect(signInPathFor("/account", "")).toBe("/auth/sign-in?next=%2Faccount");
    expect(signInPathFor("/collection", "?set=sv03.5&show=all")).toBe(
      "/auth/sign-in?next=%2Fcollection%3Fset%3Dsv03.5%26show%3Dall",
    );
  });

  it.each(["/account/export", "/admin", "/admin/review", "/auth/sign-in", "/collection/other", "/"])(
    "leaves %s alone",
    (path) => {
      expect(signInPathFor(path, "")).toBeNull();
    },
  );
});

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
