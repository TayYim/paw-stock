import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const state: {
    memberCount: number;
  } = {
    memberCount: 0,
  };

  const from = vi.fn(async () => [{ memberCount: state.memberCount }]);
  const select = vi.fn(() => ({ from }));

  return {
    state,
    db: { select },
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));

import {
  assertHouseholdCreationSignupAllowed,
  invitationRequiredSignupErrorMessage,
} from "@/lib/signup-policy";

describe("signup household creation policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.memberCount = 0;
  });

  it("allows the first no-invitation signup to create the initial household", async () => {
    await expect(assertHouseholdCreationSignupAllowed()).resolves.toBeUndefined();
  });

  it("requires later signups to use an invitation instead of creating new households", async () => {
    mocks.state.memberCount = 1;

    await expect(assertHouseholdCreationSignupAllowed()).rejects.toThrow(
      invitationRequiredSignupErrorMessage,
    );
  });
});
