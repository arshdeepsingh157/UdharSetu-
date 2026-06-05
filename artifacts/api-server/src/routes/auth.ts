import { Router, type Request, type Response } from "express";
import { GetCurrentAuthUserResponse } from "@workspace/api-zod";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  clearSession,
  createSession,
  getSessionId,
  SESSION_COOKIE,
  type SessionData,
} from "../lib/auth";
import { verifyPassword } from "../lib/password";

const router = Router();

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: process.env.FORCE_HTTPS === "true",
    sameSite: "lax",
    path: "/",
    maxAge: Number(process.env.SESSION_TTL) || 7 * 24 * 60 * 60 * 1000,
  });
}

router.get("/auth/user", (req: Request, res: Response) => {
  res.json(
    GetCurrentAuthUserResponse.parse({ user: req.isAuthenticated() ? req.user : null }),
  );
});

// Redirect browser GET /api/login → frontend login page
router.get("/login", (_req: Request, res: Response) => {
  res.redirect("/login");
});

// Accept email + password and create a session
router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};

  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, String(email)));

  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const valid = await verifyPassword(String(password), user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const sessionData: SessionData = {
    user: {
      id: user.id,
      email: user.email ?? null,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      profileImageUrl: user.profileImageUrl ?? null,
    },
    access_token: "",
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  };

  const sid = await createSession(sessionData);
  setSessionCookie(res, sid);
  res.json({ success: true });
});

router.get("/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  try {
    if (sid) await clearSession(res, sid);
    else res.clearCookie(SESSION_COOKIE, { path: "/" });
  } catch (err) {
    console.error("logout error", err);
    res.clearCookie(SESSION_COOKIE, { path: "/" });
  }
  res.redirect("/");
});

export default router;
