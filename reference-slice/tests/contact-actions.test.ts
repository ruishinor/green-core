import { describe, it, expect } from "vitest";
import { contactActions } from "../apps/web/src/contact-actions.ts";

describe("contact actions", () => {
  it("offers call and text for an ordinary phone number, with the number only", () => {
    expect(contactActions("+47 912 34 567")).toEqual([{ kind: "call", href: "tel:+4791234567" }, { kind: "sms", href: "sms:+4791234567" }]);
    expect(contactActions("(22) 33-44-55")).toEqual([{ kind: "call", href: "tel:22334455" }, { kind: "sms", href: "sms:22334455" }]);
  });
  it("offers e-mail for an address", () => {
    expect(contactActions(" kari@example.test ")).toEqual([{ kind: "email", href: "mailto:kari@example.test" }]);
  });
  it("offers nothing for emergency and short numbers or free text", () => {
    for (const m of ["112", "113", "1881", "ring naboen", "", "kari@", "tel:+4791234567"]) expect(contactActions(m)).toEqual([]);
  });
});
