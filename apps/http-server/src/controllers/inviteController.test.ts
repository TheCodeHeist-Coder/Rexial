import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const db = vi.hoisted(() => ({
    findQuiz: vi.fn(),
    findUser: vi.fn(),
    findInvite: vi.fn(),
    createInvite: vi.fn(),
    deleteInvite: vi.fn(),
    send: vi.fn(),
}));

vi.mock("@repo/db", () => ({
    prisma: {
        quiz: { findUnique: db.findQuiz },
        user: { findFirst: db.findUser },
        quizOrganizer: { findFirst: db.findInvite, create: db.createInvite, delete: db.deleteInvite },
    },
}));
vi.mock("../utils/email", () => ({ sendInviteEmail: db.send }));

import { inviteCoOrganizerController } from "./inviteController";

const run = async () => {
    const req = { params: { quizId: "quiz-1" }, body: { email: "friend@example.com" }, userId: "owner" } as unknown as Request;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
    await inviteCoOrganizerController(req, res);
    return res;
};

describe("inviteCoOrganizerController", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        db.findQuiz.mockResolvedValue({ id: "quiz-1", title: "Capitals", creatorId: "owner" });
        db.findUser.mockResolvedValue(null);
        db.findInvite.mockResolvedValue(null);
        db.createInvite.mockResolvedValue({ id: "invite-1" });
        db.send.mockResolvedValue(undefined);
    });

    it("keeps the invite and answers 200 when the email is sent", async () => {
        const res = await run();

        expect(res.status).toHaveBeenCalledWith(200);
        expect(db.deleteInvite).not.toHaveBeenCalled();
    });

    it("removes the pending invite and reports the failure when the email cannot be sent", async () => {
        db.send.mockRejectedValue(new Error("Invalid login"));

        const res = await run();

        expect(db.deleteInvite).toHaveBeenCalledWith({ where: { id: "invite-1" } });
        expect(res.status).toHaveBeenCalledWith(502);
        expect(res.status).not.toHaveBeenCalledWith(200);
    });
});
