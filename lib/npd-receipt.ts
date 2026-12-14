// Shared by the owner UI and the server action. This checks the destination
// and seller, not whether the tax authority actually registered the income.
export function receiptLink(value:string,inn:string){
  const link=value.trim().replace(/\/$/,"");
  if(link.length>400||!/^\d{12}$/.test(inn)||
    !link.startsWith("https://lknpd.nalog.ru/api/v1/receipt/"+inn+"/")||
    !/^https:\/\/lknpd\.nalog\.ru\/api\/v1\/receipt\/\d{12}\/[a-zA-Z0-9_-]+\/print$/.test(link))return null;
  return link;
}

export function receiptDraft(plan:string,minor:number){
  if((plan!=="pro"&&plan!=="lifetime")||!Number.isSafeInteger(minor)||minor<=0)return null;
  const service="Доступ к программе Chess Ascension · "+(plan==="pro"?"PRO на 30 дней":"LIFETIME без ограничения срока");
  return {service,amount:Math.floor(minor/100)+","+String(minor%100).padStart(2,"0")};
}

export function receiptMail(email:string,plan:string,minor:number,value:string,inn:string){
  const draft=receiptDraft(plan,minor);
  const link=receiptLink(value,inn);
  if(!draft||!link||!/^[-A-Za-z0-9._+]+@[a-zA-Z0-9.-]+$/.test(email))return null;
  const body=["Спасибо за покупку!",draft.service,"Сумма "+draft.amount+" ₽","Чек ФНС",link].join("\r\n");
  return "mailto:"+encodeURIComponent(email).replace("%40","@")+"?subject="+
    encodeURIComponent("Чек за доступ к Chess Ascension")+"&body="+encodeURIComponent(body);
}
