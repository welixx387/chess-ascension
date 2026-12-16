"use client";

import {createContext, useContext, useEffect, useState, type ReactNode} from "react";
import {visitorKey, visibleCount} from "@/lib/presence";

type Connection = {endpoint:string; publishableKey:string; room:string};
const Count = createContext<number | null>(null);

export function SitePresence({config, children}:{config:Connection|null; children:ReactNode}) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!config) return;
    let active = false;
    let generation = 0;
    let close: (()=>void) | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    let refresh: ReturnType<typeof setInterval> | undefined;

    function stop() {
      generation++;
      active = false;
      clearTimeout(hide);
      clearTimeout(retry);
      clearInterval(refresh);
      close?.();
      close = undefined;
      setCount(null);
    }
    async function start() {
      clearTimeout(hide);
      if (active || document.hidden || !navigator.onLine || !config) return;
      active = true;
      const run = ++generation;
      function reconnect() {
        if (run !== generation) return;
        stop();
        retry = setTimeout(start, 15_000);
      }
      try {
        const [{RealtimeClient}, key] = await Promise.all([import("@supabase/supabase-js"), visitorKey()]);
        if (run !== generation) return;
        const client = new RealtimeClient(config.endpoint, {params:{apikey:config.publishableKey}});
        const room = client.channel(config.room, {config:{presence:{key}}});
        close = () => { void client.removeAllChannels().catch(()=>client.disconnect()); };
        // Refresh the shared tab key while somebody is using the site.
        refresh = setInterval(async () => {
          const latest = await visitorKey();
          if (run === generation && latest !== key) {stop(); void start();}
        }, 5 * 60_000);
        room.on("presence", {event:"sync"}, () => {
          if (run === generation) setCount(visibleCount(room.presenceState(), key));
        }).subscribe(status => {
          if (run !== generation) return;
          if (status !== "SUBSCRIBED") {reconnect(); return;}
          void room.track({online:true}).then(result => {
            if (result !== "ok") reconnect();
          }).catch(reconnect);
        });
      } catch {
        reconnect();
      }
    }
    function visibility() {
      clearTimeout(hide);
      if (document.hidden) hide = setTimeout(stop, 15_000);
      else void start();
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", start);
    window.addEventListener("offline", stop);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", start);
    void start();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", start);
      window.removeEventListener("offline", stop);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", start);
      stop();
    };
  },[config?.endpoint,config?.publishableKey,config?.room]);
  return <Count.Provider value={count}>{children}</Count.Provider>;
}

export function OnlineCount() {
  const count = useContext(Count);
  return <span className="home-online" role="status" aria-atomic="true" data-live={count!==null}
    title={count===null?"Нет данных о посетителях":"Сейчас на всём сайте, включая гостей. Вкладки одного браузера считаются вместе."}>
    <i aria-hidden/>Онлайн <b>{count===null?"—":count.toLocaleString("ru-RU")}</b>
  </span>;
}
