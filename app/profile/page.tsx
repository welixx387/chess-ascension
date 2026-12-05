import { accountLogin } from "@/supabase/functions/chess-accounts/rules";
import Link from "next/link";
import {redirect} from "next/navigation";
import {session} from "@/lib/supabase";
import {catalog} from "@/lib/catalog";
import {THEMES} from "@/lib/levels";
import {SignOut} from "@/components/AuthForm";
export const metadata={title:"Личный кабинет"};
export const dynamic="force-dynamic";
export default async function Page(){
 const account=await session();
 if(!account)redirect("/auth");
 const user=account.user.id;
 const [{data:progress},{data:attempts},{data:skills},{data:diagnostics}]=await Promise.all([
  account.db.from("lesson_progress").select("lesson_id,best_score,updated_at,completed_at").eq("user_id",user).order("updated_at",{ascending:false}).limit(150),
  account.db.from("puzzle_attempts").select("solved,seconds,created_at").eq("user_id",user).order("created_at",{ascending:false}).limit(300),
  account.db.from("skill_profiles").select("motif,successes,attempts,due_at").eq("user_id",user),
  account.db.from("diagnostics").select("result").eq("user_id",user).order("created_at",{ascending:false}).limit(1)
 ]);
 const rows=progress||[], tactical=attempts||[], learned=rows.filter(p=>p.completed_at).length;
 const stats=(skills||[]).filter(s=>THEMES[s.motif]&&s.attempts>=2).sort((a,b)=>a.successes/a.attempts-b.successes/b.attempts);
 const titles=catalog().flatMap(m=>m.lessons);
 const weak=stats[0];
 const due=stats.filter(s=>new Date(s.due_at)<new Date()).slice(0,4);
 const rate=tactical.length?Math.round(tactical.filter(p=>p.solved).length/tactical.length*100)+"%":"—";
 const time=Math.round(tactical.reduce((a,b)=>a+b.seconds,0)/60);
 const xp=learned*50+tactical.filter(p=>p.solved).length*8;
 return <section className="wrap subpage">
  <div className="page-title spread heading-row"><div><div className="kicker">{account.plan.toUpperCase()}</div><h1>Твой кабинет</h1><p>{accountLogin(account.user.app_metadata.chess_login) ?? account.user.email}</p></div><div className="row">{account.admin&&<Link className="button secondary small" href="/admin">Управление</Link>}<SignOut/></div></div>
  <div className="dash-grid">{[[learned+" / "+titles.length,"Освоено уроков"],[rate,"Точность тактики"],[xp,"Опыт (XP)"],[time+" мин","Тактика за последние 300 попыток"],[tactical.length,"Последние попытки"],[diagnostics?.[0]?.result?.level||"—","Уровень по диагностике"]].map(([value,label])=><div className="panel" key={label}><strong>{value}</strong><p>{label}</p></div>)}</div>
  <div className="panel lesson-progress"><span className="kicker">ПЛАН ТРЕНИРОВОК</span><h2>Следующее занятие</h2>
    <p>{weak?"В последних задачах больше всего ошибок в теме «"+THEMES[weak.motif]+"». Выбери этот мотив в тренажёре и реши пять задач.":"Пройди диагностику и реши несколько задач. По попыткам появится рекомендация."}</p>
    <p>{due.length?"За неделю повтори темы — "+due.map(s=>THEMES[s.motif]).join(", ")+".":"Разбери одну завершённую партию, затем вернись к тактике."}</p>
    <div className="row"><Link href="/training" className="button secondary small">Тренажёр</Link><Link href="/diagnostic" className="button secondary small">Диагностика</Link></div>
  </div>
  <div className="panel lesson-progress"><h2>История уроков</h2>{rows.length?<ul>{rows.map(p=><li key={p.lesson_id}><Link href={"/academy/"+p.lesson_id}>{titles.find(l=>l.id===p.lesson_id)?.title||p.lesson_id}</Link><span className="gold">{p.best_score}%</span></li>)}</ul>:<p>Пройди тест к уроку, чтобы увидеть первый результат.</p>}</div>
 </section>;
}
