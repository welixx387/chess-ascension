import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Chess Ascension";
export const size = { width:1200, height:630 };
export const contentType = "image/png";

export default async function Preview() {
  const hero = await readFile(join(process.cwd(),"public","hero-stage.jpg"));
  return new ImageResponse(
    <div style={{display:"flex",width:"100%",height:"100%",alignItems:"center",background:"#000",color:"#fff"}}>
      <img width={787} height={630} src={"data:image/jpeg;base64,"+hero.toString("base64")}
        style={{position:"absolute",right:0,top:0,filter:"grayscale(100%)"}} alt=""/>
      <div style={{display:"flex",position:"absolute",inset:0,width:"100%",height:"100%",
        background:"linear-gradient(90deg, #080808 0%, #080808 36%, transparent 62%)"}}/>
      <div style={{display:"flex",flexDirection:"column",marginLeft:85,alignItems:"center"}}>
        <div style={{display:"flex",fontSize:144,lineHeight:1,letterSpacing:-8}}>Chess</div>
        <div style={{display:"flex",fontSize:30,marginTop:17,letterSpacing:13,paddingLeft:13}}>ASCENSION</div>
      </div>
    </div>,size);
}
