/*
 * Vercel Function entry. vercel.json rewrites every /api/* request here;
 * the request keeps its original path, which the Hono app routes on.
 */
import { app } from "../server/app.js";

const handle = (request: Request) => app.fetch(request);

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
