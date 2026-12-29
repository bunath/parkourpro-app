import { describe, expect, it } from "vitest";
import { formatAccessRequestDiscordMessage, formatApprovalDiscordMessage } from "./notifications";

const request = {
  ref: "REQ-ABC",
  fullname: "Marie Dupont",
  email: "marie@example.test",
  username: "marie",
  reason: "Pour le club",
  date: "2026-12-28",
  status: "pending" as const,
};

describe("formatAccessRequestDiscordMessage", () => {
  it("reprend la reference, le nom, l'e-mail et le motif", () => {
    const message = formatAccessRequestDiscordMessage(request);
    expect(message.content).toContain("REQ-ABC");
    expect(message.content).toContain("Marie Dupont");
    expect(message.content).toContain("marie@example.test");
    expect(message.content).toContain("Pour le club");
    expect(message.content).toContain("https://parkour.nathabu.fr");
  });
});

describe("formatApprovalDiscordMessage", () => {
  it("reprend l'utilisateur approuve sans exposer le code", () => {
    const message = formatApprovalDiscordMessage(request, {
      username: "marie",
      email: "marie@example.test",
      code: "654321",
    });
    expect(message.content).toContain("marie");
    expect(message.content).toContain("marie@example.test");
    // Le code ne part pas sur Discord : remise manuelle par l'admin.
    expect(message.content).not.toContain("654321");
  });
});
