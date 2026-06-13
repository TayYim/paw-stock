import { describe, expect, it } from "vitest";

import { households } from "@/db/schema";

describe("household timezone defaults", () => {
  it("uses Asia/Shanghai as the schema default timezone", () => {
    expect(households.timezone.default).toBe("Asia/Shanghai");
  });
});
