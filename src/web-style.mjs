// 页面与弹层共用同一套颜色。导航在支持背景模糊的设备上使用半透明底色。
export const STYLE = `
:root{
  color-scheme:light dark;
  --bg:#f7f8fa;--surface:#fff;--field:#f1f3f6;--edge:#d8dce4;--line:#e6e8ed;
  --text:#1c2024;--muted:#5e6572;--faint:#707889;--link:#3451b2;--tint:#e8edff;
  --accent:#3e55c6;--on-accent:#fff;--good:#167453;--bad:#bc303c;--warn:#9b5100;
  --nav:rgba(255,255,255,.96);--track:#868e9c;--pad:18px;--side:0px;
  --top:env(safe-area-inset-top);--bottom:env(safe-area-inset-bottom);
  --tabs:calc(63px + var(--bottom));--gap:14px;--radius:16px;
}
@media (prefers-color-scheme:dark){
:root{
  --bg:#101113;--surface:#1c1d21;--field:#272a30;--edge:#42454e;--line:#33363d;
  --text:#edeef0;--muted:#b0b4bf;--faint:#a4aab6;--link:#acbcff;--tint:#263358;
  --accent:#a4b6ff;--on-accent:#101a3e;--good:#71d7ac;--bad:#ff929c;--warn:#ffc375;
  --nav:rgba(28,29,33,.96);--track:#777e8b;
}}
*{box-sizing:border-box}
html{background:var(--bg);color:var(--text);-webkit-text-size-adjust:100%;scroll-padding-top:calc(74px + var(--top));scroll-padding-bottom:calc(90px + var(--tabs))}
body{margin:0;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
h1,h2,h3,p{margin:0}
h1,.big,.v{font-size:22px;letter-spacing:-.025em;line-height:1.3;font-weight:650}
h2,h3,strong,.side-brand{font-size:16px;font-weight:600}
button,input,select,textarea{color:inherit;font:inherit;min-width:0;border:0;margin:0;padding:0;background:none;border-radius:0}
button,summary,select,.click,.disclosure{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:disabled{cursor:default;opacity:.6}
button:active:not(:disabled){opacity:.75}
:focus-visible,.chevron:focus-within{outline:2px solid var(--link);outline-offset:2px;border-radius:8px}
a,.link,.link-row,.accent{color:var(--link)}
.good{color:var(--good)}.bad,.err,.danger{color:var(--bad)}.warn{color:var(--warn)}
.muted,.hint,.eyebrow,.foot,.intro,.chev,.l2,.k,.s,.state,.empty,.wait,.group-title,.value,summary{color:var(--muted)}
.hint,.foot,.eyebrow,.k,.s,.meta,.l2,.err,.pill,.badge,.count,.tab-label,.group-title,.state,.explain summary,.intro{font-size:13px}
.grow{flex:1;min-width:0}
.ic,.chip,.chev,.logo,.ico{display:inline-flex;align-items:center;justify-content:center;flex:none}
.logo{color:white;background:#3e55c6;width:32px;height:32px;border-radius:10px}
picture.logo img{width:100%;border-radius:inherit}
.appbar,.brand,.side-brand,.tab,.tabs,.pill,.badge,.hero,.card-head,.row,.actions,.savebar,.sheet-head,summary{display:flex;align-items:center}
.main{max-width:700px;margin:auto;padding:0 max(16px,env(safe-area-inset-right)) calc(var(--tabs) + 30px) max(16px,env(safe-area-inset-left))}
.appbar{position:sticky;top:0;z-index:2;gap:12px;height:calc(72px + var(--top));padding-top:var(--top);background:var(--bg)}
.appbar:before{position:absolute;content:"";inset:0 -16px;background:inherit;z-index:-1}
.scrolled .appbar:before{border-bottom:.5px solid var(--edge)}
.brand,.side-brand{gap:10px;font-weight:600}
.brand{font-size:16px}
.brand:after{content:"";height:16px;border-right:.5px solid var(--edge);margin-left:2px}
.page-title{font-size:16px}
.pill{margin-left:auto;gap:7px;font-weight:500}
.pill:before,.badge.good:before,.badge.bad:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.tabs{background:var(--surface);position:fixed;left:0;right:0;bottom:0;height:var(--tabs);padding:0 env(safe-area-inset-right) var(--bottom) env(safe-area-inset-left);border-top:.5px solid var(--edge);z-index:3}
.tab{flex:1;flex-direction:column;justify-content:center;color:var(--muted);gap:3px;height:100%}
.tab[aria-current=page]{color:var(--link);font-weight:600}
.tab[aria-current=page] svg{stroke-width:2.2}
.side-brand{display:none}
.slot{min-width:0}
.page{display:grid;gap:var(--gap);align-items:start;grid-template-columns:minmax(0,1fr)}
.card,.notice{border-radius:var(--radius);border:.5px solid var(--edge);background:var(--surface)}
.card{padding:0 var(--pad)}
.card-head,.hero,.sheet-head{gap:12px;min-height:56px;padding:14px 0}
.card-head:has(.link){padding:6px 0}
.card-head+.list,.row+.row,.list>.slot,.list>.slot+.row,details{border-top:.5px solid var(--line)}
.row{position:relative;gap:12px;min-height:51px;padding:3px 0;width:100%;text-align:left}
.value{text-align:right;min-width:0;flex:1}
.label{flex:none;max-width:48%}
.row>.label:first-child{margin-right:auto}
.row input:focus-visible{outline-offset:0;padding:0 6px}
@media (max-width:360px){:root{--pad:14px}.row{gap:8px}.hero{gap:8px}.hero .big{font-size:16px}.s{font-size:12px}.appbar{gap:8px}.brand{gap:6px}}
.link{font-weight:500;min-height:44px;flex:none}
.hint{margin-top:3px}
.foot,.hint,.reply,.dialog p,.notice p{white-space:pre-line}
.foot{padding:2px 0 16px;line-height:1.65}
.actions{gap:10px;padding:14px 0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;background:var(--field);border-radius:10px;min-height:44px;font-weight:550;flex:1;padding:8px 12px;line-height:1.35}
.btn.primary{background:var(--accent);color:var(--on-accent)}
.btn.small{flex:none;font-size:13px}
.actions:has(>.small:only-child){justify-content:flex-end;padding:0}
.actions .small:only-child{background:none;padding:0}
.hero{padding:20px 0 4px}
.hero .badge:before{display:none}
.hero .chip{background:var(--tint);color:var(--link);height:46px;width:46px;border-radius:13px}
.hero .chip svg{width:28px;height:28px}
.eyebrow{margin-bottom:1px}
.badge{gap:6px;flex:none;font-weight:500}
.badge:not(.good,.bad,.accent){color:var(--muted)}
.banner{display:flex;align-items:flex-start;gap:8px;margin-top:12px;font-size:13px}
summary{list-style:none;min-height:46px;gap:10px;font-size:13px;justify-content:space-between}
summary::-webkit-details-marker{display:none}
.chev{transition:transform .18s ease-out}
[aria-expanded=true] .chev,details[open] .chev{transform:rotate(90deg)}
details .row{font-size:13px;min-height:40px}
details .row:last-child{padding-bottom:12px}
.stats{display:grid;grid-template-columns:1fr 1.35fr 1fr;padding-bottom:18px}
.tile{text-align:center;min-width:0;padding:0 4px}
.tile+.tile{border-left:.5px solid var(--line)}
.v{margin:4px 0 6px}
.meter{display:block;width:66%;margin:8px auto 0}
.track{fill:var(--line)}.fill{fill:currentColor}
[data-slot=takeover] .list{display:grid;grid-template-columns:1fr 1fr;column-gap:16px}
[data-slot=takeover] .row{gap:7px;font-size:13px}
[data-slot=takeover] .row:nth-child(2){border:0}
[data-slot=takeover] .label{max-width:none}
[data-slot=takeover] .badge{font-size:0;gap:0}
[data-slot=takeover] .badge:not(.good):before{content:"";border:1px solid var(--track);width:6px;height:6px;border-radius:50%}
.chip svg{width:19px;height:19px}
.log,.tpl{padding:12px 0}
.log .chip{color:var(--muted)}
.log .l2{display:flex;flex-wrap:wrap;gap:1px 10px}
.log .l2 span{min-width:0}
.l1{font-weight:500}
.l2,.err{margin-top:3px}
.empty{text-align:center;padding:26px 0 36px}
.empty .t{font-weight:600;color:var(--text);margin-bottom:6px}
.row input[type=text],.search{height:44px;font-size:16px;flex:1}
.row input[type=text]{text-align:right;text-overflow:ellipsis}
input::placeholder,textarea::placeholder{color:var(--faint);opacity:1}
.secret{-webkit-text-security:disc}
.row.chevron select{font-size:16px;position:absolute;inset:0;width:100%;height:100%;opacity:0}
.row.chevron:after{content:"";width:7px;height:7px;border:solid var(--muted);border-width:0 1.5px 1.5px 0;transform:translateY(-2px) rotate(45deg);margin-right:3px;flex:none}
.chevron .value{color:var(--text)}
.segmented{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(max-content,1fr);background:var(--field);padding:3px;border-radius:10px;min-height:44px}
.segmented:only-child{flex:1}
.segmented button{white-space:nowrap;padding:5px 13px;border-radius:7px;color:var(--muted);font-size:13px}
.segmented [aria-pressed=true]{background:var(--surface);color:var(--text);font-weight:600;box-shadow:0 1px 3px #0002}
.switch{width:46px;height:28px;position:relative;background:var(--track);padding:3px;border-radius:20px;flex:none}
.switch:after{content:"";position:absolute;inset:-8px}
.knob{width:22px;height:22px;display:block;border-radius:50%;background:white;box-shadow:0 1px 3px #0003;transition:transform .18s ease-out}
.switch[aria-checked=true]{background:#3e60cc}
.switch[aria-checked=true] .knob{transform:translateX(18px)}
.block{display:block;padding:14px 0}
textarea{font-size:16px;display:block;resize:vertical;line-height:1.6}
textarea,.search{width:100%;background:var(--field);padding:10px 12px;border-radius:10px}
textarea[readonly]{background:none;padding:0;resize:none}
.sublabel{margin-bottom:8px}
.block+.actions{border:0;padding-top:0}
.result{display:grid;gap:6px;grid-template-columns:minmax(0,1fr)}
.reply{white-space:pre-wrap;color:var(--text)}
.result img{max-width:100%;margin:auto;border-radius:10px}
.wait{justify-content:center;font-size:13px}
.spin{display:inline-block;width:16px;height:16px;flex:none;border:2px solid;border-right-color:transparent;border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
[data-slot=tools] .foot+.list{border-top:.5px solid var(--line)}
[data-slot=look] .row{padding:12px 0}
.prompt-list{margin-top:7px;border:.5px solid var(--edge);border-radius:var(--radius);background:var(--surface);padding:0 var(--pad)}
.prompt-list .card{padding:0;border:0;border-radius:0;background:none}
.prompt-list>div+div{border-top:.5px solid var(--line)}
.prompt-list .preview p+p.eyebrow{margin-top:10px}
.prompt-list .preview .reply{margin-top:2px}
.prompt-list .hint{margin-top:8px}
.explain{border:0;margin-top:-12px;padding-bottom:12px}
.explain summary{min-height:44px;padding:6px 0}
.explain[open] summary{border-bottom:.5px solid var(--line);margin-bottom:10px}
.state{margin-top:6px}
.state.active{color:var(--text)}
.savebar,.toast{position:fixed;left:calc(50% + var(--side)/2);transform:translateX(-50%);display:none;z-index:5;border-radius:14px;box-shadow:0 4px 24px #1118271f}
body:has(.savebar.show) .main{padding-bottom:calc(var(--tabs) + 98px)}
.savebar{bottom:var(--tabs);padding:8px max(16px,env(safe-area-inset-right)) 8px max(16px,env(safe-area-inset-left));width:100%;background:var(--surface);border-top:.5px solid var(--edge);border-radius:0;gap:8px;box-shadow:0 -3px 12px #11182708}
.count{flex:1}
.savebar.show{display:flex}
.toast{background:var(--text);color:var(--surface);top:calc(12px + var(--top));max-width:90%;padding:12px 18px;font-size:13px;pointer-events:none;z-index:8}
.toast.bad{background:var(--bad);color:var(--surface)}
.toast.show{display:block}
.mask{position:fixed;inset:0;z-index:6;background:rgba(9,12,20,.38);display:flex;align-items:center;justify-content:center;padding:16px}
body:has(.mask){overflow:hidden}
.mask.bottom{align-items:flex-end;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)}
.dialog,.sheet{background:var(--surface);border-radius:20px;width:100%;max-height:90%;overflow:auto;overscroll-behavior:contain}
.dialog{max-width:360px;padding:22px}
.dialog p{margin:10px 0 18px;color:var(--muted)}
.dialog .actions{padding:0}
.sheet{border-radius:20px 20px 0 0;max-width:540px;padding:0 var(--pad) calc(16px + var(--bottom))}
.sheet-head{position:sticky;top:0;z-index:1;background:var(--surface);justify-content:space-between;padding:6px 0}
.sheet-body>.search{margin-bottom:8px}
.group-title{padding:16px 0 6px}
.tpl,.pick,.link-row{min-height:48px}
.pick[aria-pressed=true]{color:var(--link);font-weight:600}
.sheet-note{padding:18px 0}
.notice{text-align:center;margin:15vh auto;width:min(400px,100% - 32px);padding:32px;white-space:pre-line}
.notice .logo{margin:0 auto 14px;width:44px;height:44px}
.notice p{color:var(--muted);margin-top:12px}
@media (min-width:600px){
.mask.bottom{align-items:center;padding:24px}
.sheet{border-radius:20px}
[data-slot=takeover] .badge{font-size:13px;gap:6px}
[data-slot=takeover] .row{font-size:15px}
}
@media (min-width:900px){
:root{--side:212px;--tabs:var(--bottom);--pad:22px;--gap:20px}
.shell{padding-left:var(--side)}
.main{max-width:1040px;padding-inline:36px}
.tabs{display:flex;flex-direction:column;align-items:stretch;gap:4px;top:0;right:auto;width:var(--side);height:100%;padding:var(--top) 16px var(--bottom) max(16px,env(safe-area-inset-left));border:0;border-right:.5px solid var(--edge)}
.tab,.side-brand{display:flex;flex-direction:row;justify-content:flex-start;gap:12px;padding:0 14px;flex:none;height:46px;border-radius:10px}
.tab-label{font-size:15px}
.tab svg{height:19px;width:19px}
.side-brand{height:84px;margin-bottom:12px;padding-left:10px}
.tab[aria-current=page]{background:var(--tint)}
.brand{display:none}
.appbar{height:calc(84px + var(--top))}
.page-title{font-size:22px}
.main:not(:has([data-page=overview])){max-width:800px}
.savebar{width:460px;bottom:calc(20px + var(--bottom));border:.5px solid var(--edge);border-radius:14px;box-shadow:0 4px 24px #1118271f}
}
@media (min-width:1100px){
.main:has([data-page=models]){max-width:1040px}
.page[data-page=models]{grid-template-columns:1fr 1fr;grid-template-areas:"model test" "model image" "tools image" ". image";grid-template-rows:auto auto auto 1fr}
[data-slot=model]{grid-area:model}
[data-slot=test]{grid-area:test}
[data-slot=tools]{grid-area:tools}
[data-slot=image]{grid-area:image}
.page[data-page=overview]{grid-template-columns:minmax(330px,2fr) minmax(0,3fr);grid-template-areas:"hero stats" "hero history" "takeover history" ". history";grid-template-rows:auto auto auto 1fr}
[data-slot=hero]{grid-area:hero}
[data-slot=stats]{grid-area:stats}
[data-slot=takeover]{grid-area:takeover}
[data-slot=history]{grid-area:history}
[data-slot=takeover] .list{display:block}
[data-slot=takeover] .row:nth-child(2){border-top:.5px solid var(--line)}
}
@media (hover:hover) and (pointer:fine){
input,textarea,.row input[type=text],.search{font-size:15px}
.tab:hover:not([aria-current]),.btn:not(.primary):hover,.row:is(.tpl,.pick,.link-row):hover{background:var(--field)}
.link:hover,a:hover{text-decoration:underline}
.btn.primary:hover{filter:brightness(.95)}
}
html.theme-minimal{--radius:10px;--gap:10px;--bg:#f2f2f7}
@media (prefers-color-scheme:dark){html.theme-minimal{--bg:#000}}
@media (prefers-reduced-transparency:no-preference) and (prefers-contrast:no-preference) and (forced-colors:none){
@supports ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px))){
html:not(.theme-minimal) :is(.tabs,.savebar){background:var(--nav);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
}}
@media (prefers-contrast:more){:root{--muted:var(--text);--edge:var(--text);--line:var(--text)}}
@media (forced-colors:active){.knob{background:ButtonText}.switch,.btn,.tab[aria-current],.segmented [aria-pressed=true]{border:1px solid ButtonText}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;
