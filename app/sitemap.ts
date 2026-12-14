import {openingCourses} from "@/lib/openings";
import {catalog} from "@/lib/catalog";
import type { MetadataRoute } from "next";
export default function sitemap():MetadataRoute.Sitemap {
 const base=process.env.APP_ORIGIN||(process.env.VERCEL_PROJECT_PRODUCTION_URL?"https://"+process.env.VERCEL_PROJECT_PRODUCTION_URL:"https://chess-ascension-welixxx.vercel.app");
 return ["","/academy","/training","/analysis","/pricing","/diagnostic","/play","/coordinates",...openingCourses.flatMap(c=>["/academy/openings/"+c.id,...(c.free?c.chapters.map(ch=>"/academy/"+c.id+"-"+String(ch.number).padStart(2,"0")):[])]),...catalog().flatMap(m=>m.lessons.filter(l=>l.free).map(l=>"/academy/"+l.id))].map(url=>({url:base+url}));
}
