import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {rules:{userAgent:"*",allow:"/",disallow:["/api/","/profile","/auth/","/admin/","/billing/"]},sitemap:process.env.APP_ORIGIN ? process.env.APP_ORIGIN+"/sitemap.xml":undefined};
}
