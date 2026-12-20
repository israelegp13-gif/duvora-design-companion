import { Coins, Heart, Luggage, Plane, Sparkles, Sun } from "lucide-react";

export function GoalsDreamAnimation() {
  return (
    <div className="dream-scene" role="img" aria-label="Ilustração animada de um casal preparando uma viagem juntos, com sonhos e moedas ao redor">
      <div className="dream-sun"><Sun size={25} strokeWidth={1.6} /></div>
      <div className="dream-orbit dream-orbit-one" />
      <div className="dream-orbit dream-orbit-two" />
      <div className="dream-cloud dream-cloud-one" />
      <div className="dream-cloud dream-cloud-two" />
      <div className="dream-ticket"><Plane size={22} /><span>PRÓXIMA PARADA</span><strong>Nosso sonho</strong></div>
      <div className="dream-coin dream-coin-one"><Coins size={19} /></div>
      <div className="dream-coin dream-coin-two"><Coins size={15} /></div>
      <div className="dream-heart"><Heart size={20} fill="currentColor" /></div>
      <div className="dream-couple">
        <div className="dream-person dream-person-one"><span className="dream-head" /><span className="dream-body" /></div>
        <div className="dream-person dream-person-two"><span className="dream-head" /><span className="dream-body" /></div>
        <div className="dream-hands" />
      </div>
      <div className="dream-luggage"><Luggage size={34} strokeWidth={1.7} /></div>
      <div className="dream-ground" />
      <div className="dream-spark dream-spark-one"><Sparkles size={16} /></div>
      <div className="dream-spark dream-spark-two"><Sparkles size={12} /></div>
      <style>{`
        .dream-scene{position:relative;width:min(100%,340px);height:190px;margin:0 auto 18px;overflow:hidden;border-radius:26px;background:linear-gradient(145deg,#e8eee5 0%,#f4eee2 62%,#f1dfd1 100%);isolation:isolate}
        .dream-sun{position:absolute;right:42px;top:22px;color:#c98f72;animation:dream-sunrise 5s ease-in-out infinite}
        .dream-orbit{position:absolute;border:1px solid rgba(38,63,54,.13);border-radius:50%;transform:rotate(-15deg)}
        .dream-orbit-one{width:245px;height:110px;left:45px;top:38px}
        .dream-orbit-two{width:290px;height:145px;left:25px;top:18px;transform:rotate(18deg)}
        .dream-cloud{position:absolute;width:38px;height:12px;border-radius:20px;background:rgba(255,255,255,.65)}
        .dream-cloud:before,.dream-cloud:after{content:"";position:absolute;bottom:3px;border-radius:50%;background:inherit}
        .dream-cloud:before{width:17px;height:17px;left:7px}.dream-cloud:after{width:13px;height:13px;left:19px}
        .dream-cloud-one{top:45px;left:28px;animation:dream-cloud 7s ease-in-out infinite}
        .dream-cloud-two{top:75px;right:24px;transform:scale(.7);animation:dream-cloud 8s ease-in-out infinite reverse}
        .dream-ticket{position:absolute;z-index:3;top:25px;left:25px;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:9px 12px;border:1px dashed rgba(38,63,54,.28);border-radius:10px;background:#fffaf0;color:#263f36;box-shadow:0 5px 12px #263f3614;transform:rotate(-8deg);animation:dream-ticket-float 4s ease-in-out infinite}
        .dream-ticket span{font-size:7px;font-weight:800;letter-spacing:1px}.dream-ticket strong{font-size:10px}
        .dream-coin{position:absolute;z-index:4;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#e6c98b;color:#806331;box-shadow:0 4px 10px #80633120}
        .dream-coin-one{right:54px;bottom:44px;animation:dream-coin 3.2s ease-in-out infinite}
        .dream-coin-two{right:25px;bottom:78px;width:26px;height:26px;animation:dream-coin 3.8s ease-in-out .5s infinite}
        .dream-heart{position:absolute;z-index:4;left:calc(50% - 9px);top:43px;color:#c98f72;animation:dream-heart 2.5s ease-in-out infinite}
        .dream-couple{position:absolute;z-index:2;left:50%;bottom:27px;width:112px;height:105px;transform:translateX(-50%)}
        .dream-person{position:absolute;bottom:0;width:48px;height:90px}
        .dream-person-one{left:13px;transform:rotate(-4deg)}.dream-person-two{right:10px;transform:rotate(4deg)}
        .dream-head{position:absolute;top:5px;left:12px;width:27px;height:27px;border-radius:50%;background:#bd8062;box-shadow:inset -4px -3px 0 #9f654f}
        .dream-person-two .dream-head{background:#d5a17c;box-shadow:inset -4px -3px 0 #b98261}
        .dream-body{position:absolute;bottom:0;left:3px;width:43px;height:58px;border-radius:22px 22px 8px 8px;background:#263f36}
        .dream-person-two .dream-body{background:#a9b9a6}
        .dream-hands{position:absolute;z-index:3;left:49px;top:50px;width:18px;height:7px;border-radius:10px;background:#bd8062;transform:rotate(18deg)}
        .dream-luggage{position:absolute;z-index:4;left:calc(50% + 48px);bottom:29px;color:#c98f72;animation:dream-luggage 3.4s ease-in-out infinite}
        .dream-ground{position:absolute;bottom:18px;left:12%;width:76%;height:12px;border-radius:50%;background:rgba(38,63,54,.10);filter:blur(5px)}
        .dream-spark{position:absolute;color:#c98f72}.dream-spark-one{top:88px;left:26%;animation:dream-twinkle 2s ease-in-out infinite}.dream-spark-two{right:27%;top:27px;animation:dream-twinkle 2.5s ease-in-out .6s infinite}
        @keyframes dream-ticket-float{0%,100%{transform:translateY(0) rotate(-8deg)}50%{transform:translateY(-7px) rotate(-5deg)}}
        @keyframes dream-coin{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-8px) rotate(12deg)}}
        @keyframes dream-heart{0%,100%{transform:scale(.9) translateY(0)}50%{transform:scale(1.15) translateY(-5px)}}
        @keyframes dream-luggage{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-4px) rotate(5deg)}}
        @keyframes dream-cloud{0%,100%{translate:0 0}50%{translate:8px -3px}}
        @keyframes dream-sunrise{0%,100%{transform:rotate(-8deg) scale(1)}50%{transform:rotate(8deg) scale(1.08)}}
        @keyframes dream-twinkle{0%,100%{opacity:.45;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
        @media(prefers-reduced-motion:reduce){.dream-scene *{animation:none!important}}
        @media(max-width:360px){.dream-scene{height:170px}.dream-ticket{left:14px;top:20px}.dream-sun{right:25px}}
      `}</style>
    </div>
  );
}
