import "server-only";

export const dbConfig = () => {
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && key ? {url,key} : null;
};
export const cookieOptions = {
  httpOnly:true, secure:process.env.NODE_ENV==="production", sameSite:"lax" as const, path:"/",
};
