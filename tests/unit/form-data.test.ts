import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  FormValidationError,
  messageUrl,
  parseFormData,
  userFacingErrorMessage,
} from "@/lib/form-data";

describe("form data parsing", () => {
  it("throws the first explicit Chinese validation message", () => {
    const formData = new FormData();
    formData.set("name", "");

    expect(() =>
      parseFormData(z.object({ name: z.string().trim().min(1, "请输入名称") }), formData),
    ).toThrow("请输入名称");
  });

  it("keeps the first invalid field name for field-nearby errors", () => {
    const formData = new FormData();
    formData.set("quantity", "");

    expect(() =>
      parseFormData(z.object({ quantity: z.string().trim().min(1, "请输入数量") }), formData),
    ).toThrow(FormValidationError);

    try {
      parseFormData(z.object({ quantity: z.string().trim().min(1, "请输入数量") }), formData);
    } catch (error) {
      expect(error).toMatchObject({ field: "quantity", message: "请输入数量" });
    }
  });

  it("uses a Chinese fallback for schema errors without a product message", () => {
    const formData = new FormData();
    formData.set("role", "bad-role");

    expect(() =>
      parseFormData(z.object({ role: z.enum(["owner", "admin"]) }), formData),
    ).toThrow("表单输入无效");
  });

  it("builds message URLs with optional form field metadata", () => {
    expect(messageUrl("/app/inbound?itemId=abc", "error", "请输入数量", { field: "quantity" })).toBe(
      "/app/inbound?itemId=abc&error=%E8%AF%B7%E8%BE%93%E5%85%A5%E6%95%B0%E9%87%8F&field=quantity",
    );
  });

  it("keeps user-facing action errors Chinese", () => {
    expect(userFacingErrorMessage(new Error("库存不足"))).toBe("库存不足");
    expect(userFacingErrorMessage(new Error("database is down"))).toBe("操作失败，请检查输入后重试");
  });
});
