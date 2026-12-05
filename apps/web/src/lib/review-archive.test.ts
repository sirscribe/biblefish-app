import { describe, expect, it } from "vitest";

import { parseArchiveRequest } from "./review-archive";

const ID = "11111111-1111-4111-8111-111111111111";

describe("parseArchiveRequest", () => {
  it("accepts a citation archive", () => {
    expect(parseArchiveRequest({ kind: "citation", ids: [ID], archived: true })).toEqual({
      kind: "citation",
      ids: [ID],
      archived: true,
    });
  });

  it("accepts restoring a crisis", () => {
    expect(parseArchiveRequest({ kind: "crisis", ids: [ID], archived: false })).toEqual({
      kind: "crisis",
      ids: [ID],
      archived: false,
    });
  });

  it("rejects a missing kind, a non-uuid, an empty list, and duplicates", () => {
    expect(parseArchiveRequest({ ids: [ID], archived: true })).toEqual({ error: "bad request" });
    expect(parseArchiveRequest({ kind: "crisis", ids: ["nope"], archived: true })).toEqual({
      error: "bad request",
    });
    expect(parseArchiveRequest({ kind: "crisis", ids: [], archived: true })).toEqual({
      error: "bad request",
    });
    expect(parseArchiveRequest({ kind: "crisis", ids: [ID, ID], archived: true })).toEqual({
      error: "bad request",
    });
    expect(parseArchiveRequest(null)).toEqual({ error: "bad request" });
  });
});
