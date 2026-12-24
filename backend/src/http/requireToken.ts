import type { RequestHandler } from "express";

/** Lets a request pass only if it has the header "Authorization: Bearer <token>". */
export function requireToken(token: string): RequestHandler {
  return (req, res, next) => {
    const sentToken = req.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
    // An empty token means authentication is off, as for the WebSockets.
    if (token === "" || sentToken === token) {
      next();
      return;
    }
    res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "Wrong or missing token" });
  };
}
