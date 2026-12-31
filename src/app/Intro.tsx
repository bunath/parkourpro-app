import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "./Brand";

export function Intro() {
  const [visible, setVisible] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const finish = useCallback(() => {
    setClosing(true);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setVisible(false), 350);
  }, []);
  useEffect(() => {
    if (!visible) return;
    const fallback = window.setTimeout(finish, 6500);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", key);
    return () => { window.clearTimeout(fallback); window.removeEventListener("keydown", key); };
  }, [visible, finish]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  if (!visible) return null;
  return <div className={"intro " + (closing ? "intro-closing" : "")} role="dialog" aria-label="Lancement de PARKOUR-PRO" aria-modal="true">
    <div className="intro-media">
      <video src="/splash/intro.mp4" poster="/splash/poster.jpg" autoPlay muted playsInline
        onEnded={finish} onError={() => window.setTimeout(finish, 1400)} />
    </div>
    <div className="intro-shade"/>
    <div className="intro-top"><span className="intro-index"><span className="live-dot"/> PARKOUR-PRO / 01</span>
      <button className="intro-skip" onClick={finish} autoFocus>Passer <ArrowRight size={15}/></button></div>
    <div className="intro-lockup"><BrandMark/><div><div className="intro-wordmark">PARKOUR<span>PRO</span></div>
      <div className="intro-sub">GESTION SPORTIVE <span>·</span> 4.0</div></div></div>
    <div className="intro-progress"><span/></div>
  </div>;
}

