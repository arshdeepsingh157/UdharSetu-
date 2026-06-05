import { type Request, type Response, type NextFunction } from "express";
import type { AuthUser } from "@workspace/api-zod";
import { clearSession, getSessionId, getSession } from "../lib/auth";

declare global {
  namespace Express {
    interface User extends AuthUser {}

    interface Request {
      isAuthenticated(): this is AuthedRequest;

      user?: User | undefined;
    }

    export interface AuthedRequest {
      user: User;
    }
  }
}

// OIDC removed: no token refresh. Sessions are validated by existence/expiry only.

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // Dev bypass: when DISABLE_AUTH=true, treat requests as authenticated
  if (process.env.DISABLE_AUTH === "true") {
    const devUser: AuthUser = {
      id: process.env.DEV_ADMIN_ID ?? "local-admin",
      email: process.env.DEV_ADMIN_EMAIL ?? "dev@local",
      firstName: process.env.DEV_ADMIN_FIRST_NAME ?? "Dev",
      lastName: process.env.DEV_ADMIN_LAST_NAME ?? "Admin",
      profileImageUrl: null,
    };
    req.user = devUser as unknown as Express.User;
    req.isAuthenticated = function (this: Request) {
      return true;
    } as Request["isAuthenticated"];
    next();
    return;
  }
  req.isAuthenticated = function (this: Request) {
    return this.user != null;
  } as Request["isAuthenticated"];

  const sid = getSessionId(req);
  if (!sid) {
    next();
    return;
  }

  const session = await getSession(sid);
  if (!session?.user?.id) {
    await clearSession(res, sid);
    next();
    return;
  }

  req.user = session.user as unknown as Express.User;
  next();
}
