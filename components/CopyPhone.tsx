"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyPhone({phone}: {phone:string}) {
  const [copied,setCopied] = useState(false);
  return <div className="manual-number">
    <strong>{phone}</strong>
    <button className="iconbtn" type="button" aria-label="Копировать номер" onClick={async ()=>{
      try { await navigator.clipboard.writeText(phone); setCopied(true); }
      catch { setCopied(false); }
    }}>{copied ? <Check size={17}/> : <Copy size={17}/>}</button>
    <span role="status" className="manual-copy-status">{copied && "Скопировано"}</span>
  </div>;
}
