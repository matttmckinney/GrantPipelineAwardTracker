import { describe, expect, it } from "vitest";
import { likelyOrgs, plainOrgName, workDomain } from "./orgs";

describe("organization matches", () => {
  const orgs = [
    { key: "riverbend center", name: "Riverbend Center", people: ["ana@riverbend.example"] },
    { key: "org_1", name: "Lakes College", people: ["sam@gmail.com"] },
  ];

  it("ignores case, punctuation and company endings", () => {
    expect(plainOrgName("The Riverbend Center, Inc.")).toBe(plainOrgName("riverbend  center"));
    expect(plainOrgName("Smith & Sons")).toBe(plainOrgName("Smith and Sons"));
    expect(plainOrgName("The Company")).toBe("the company");
    expect(plainOrgName("Riverbend North")).not.toBe(plainOrgName("Riverbend"));
  });

  it("matches on name or on work email domain, never on personal mail", () => {
    expect(likelyOrgs({ org: "RIVERBEND CENTER INC", email: "x@other.example" }, orgs).map((o) => o.key)).toEqual(["riverbend center"]);
    expect(likelyOrgs({ org: "Riverbend ELC", email: "x@Riverbend.example" }, orgs).map((o) => o.key)).toEqual(["riverbend center"]);
    expect(likelyOrgs({ org: "Someone Else", email: "x@gmail.com" }, orgs)).toEqual([]);
    expect(workDomain("a@gmail.com")).toBe("");
  });
});
