import { describe, expect, it } from "vitest";
import { billingIssueEmail } from "./billingIssue";

describe("billingIssueEmail", () => {
  it("renvoie vers les réglages du bon store", () => {
    expect(billingIssueEmail("APP_STORE").body).toContain("apps.apple.com/account/subscriptions");
    expect(billingIssueEmail("PLAY_STORE").body).toContain("play.google.com/store/account/subscriptions");
  });
});
