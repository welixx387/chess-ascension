import {catalog} from "@/lib/catalog";
import type { MetadataRoute } from "next";
export default function sitemap():MetadataRoute.Sitemap {
 const base=process.env.APP_ORIGIN||(process.env.VERCEL_PROJECT_PRODUCTION_URL?"https://"+process.env.VERCEL_PROJECT_PRODUCTION_URL:"https://chess-ascension-welixxx.vercel.app");
 return ["","/academy","/training","/analysis","/pricing","/diagnostic","/play","/coordinates",...catalog().flatMap(m=>m.lessons.filter(l=>l.free).map(l=>"/academy/"+l.id))].map(url=>({url:base+url}));
}
