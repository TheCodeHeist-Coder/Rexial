import { afterEach, describe, expect, it, vi } from "vitest";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));

vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

// the SMTP settings are read when the module loads
const load = async (user: string, pass: string) => {
    vi.resetModules();
    vi.stubEnv("SMTP_USER", user);
    vi.stubEnv("SMTP_PASS", pass);
    return (await import("./email")).sendInviteEmail;
};

describe("sendInviteEmail", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.clearAllMocks();
    });

    it("rejects when the mail server refuses the message", async () => {
        sendMail.mockRejectedValue(new Error("Invalid login"));
        const send = await load("sender@example.com", "wrong");

        await expect(send("friend@example.com", "Capitals", "http://localhost/invite")).rejects.toThrow("Invalid login");
    });

    it("only logs the link when SMTP is not configured", async () => {
        const send = await load("", "");

        await expect(send("friend@example.com", "Capitals", "http://localhost/invite")).resolves.toBeUndefined();
        expect(sendMail).not.toHaveBeenCalled();
    });
});
