import type { Metadata } from "next";
import "@fontsource-variable/onest";
import "./desk.css";

export const metadata:Metadata={
  title:"Платежи · Chess Ascension",
  description:"Панель владельца Chess Ascension",
  robots:{index:false,follow:false},
};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="ru"><body>{children}</body></html>;
}
