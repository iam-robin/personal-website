import type { APIRoute } from "astro";

/**
 * /work became /about. It was shared in job applications, so it keeps
 * working. On demand, not prerendered: only a real 301 tells search engines
 * the move is permanent.
 */
export const prerender = false;

export const GET: APIRoute = ({ url, redirect }) => redirect(`/about${url.search}`, 301);
