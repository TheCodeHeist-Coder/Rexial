import express from "express";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
    findUser: vi.fn(),
    aggregate: vi.fn(),
    answerCount: vi.fn(),
}));

vi.mock("@repo/db", () => ({
    prisma: {
        user: { findUnique: db.findUser },
        participant: { aggregate: db.aggregate },
        participantAnswer: { count: db.answerCount },
        apiRequestLog: {
            findMany: vi.fn().mockResolvedValue([]),
            count: vi.fn().mockResolvedValue(0),
            groupBy: vi.fn().mockResolvedValue([]),
        },
    },
    Prisma: {},
}));

import usersRouter from "./users";

const getUser = async () => {
    const app = express().use("/users", usersRouter);
    const server = app.listen(0);
    try {
        const { port } = server.address() as AddressInfo;
        const response = await fetch(`http://127.0.0.1:${port}/users/user-1`);
        return await response.json() as { stats: Record<string, number>; participations: unknown[] };
    } finally {
        server.close();
    }
};

describe("GET /users/:id", () => {
    it("totals every game, not only the 50 that are listed", async () => {
        const latest = Array.from({ length: 50 }, (_, i) => ({
            id: `p${i}`,
            username: "player",
            score: 10,
            joinedAt: new Date(),
            session: { id: `s${i}`, status: "FINISHED", quiz: { id: "q", title: "Quiz" } },
            _count: { answers: 2 },
        }));
        db.findUser.mockResolvedValue({
            id: "user-1",
            name: "Player",
            _count: { quizzes: 0, participants: 80 },
            quizzes: [],
            quizOrganizers: [],
            participants: latest,
        });
        db.aggregate.mockResolvedValue({ _sum: { score: 800 } });
        db.answerCount.mockImplementation(async ({ where }) => (where.isCorrect ? 120 : 160));

        const body = await getUser();

        expect(body.stats).toMatchObject({ quizzesPlayed: 80, totalScore: 800, answered: 160, correct: 120 });
        expect(body.participations).toHaveLength(50);
        expect(db.aggregate).toHaveBeenCalledWith({ where: { userId: "user-1" }, _sum: { score: true } });
    });
});
