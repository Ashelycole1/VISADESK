import { getAuth } from "@/server/auth/neon";

type Handlers = ReturnType<ReturnType<typeof getAuth>["handler"]>;
type Args = Parameters<Handlers["GET"]>;

const handle = (method: keyof Handlers) => (...args: Args) => getAuth().handler()[method](...args);

export const GET = handle("GET");
export const POST = handle("POST");
export const PUT = handle("PUT");
export const DELETE = handle("DELETE");
export const PATCH = handle("PATCH");
