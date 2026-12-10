export const STYLES = /* css */ `
  :host{--ok:#34D399;--bad:#F87171}
  [hidden]{display:none!important}
  .shell{container-type:inline-size}
  .aki{display:grid;gap:1.1rem;padding:1rem;border:1px solid var(--line);border-radius:16px;background:#0C0C10;transition:border-color .2s}
  :host(:focus-within) .aki{border-color:rgba(139,140,248,.45)}
  @container (min-width:40rem){.aki{padding:1.25rem 1.5rem}}
  h4{margin:0;letter-spacing:-.015em}
  p{margin:0}
  .muted{color:var(--muted)}

  .btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:2.75rem;padding:0 1.1rem;border:1px solid var(--line);
    border-radius:10px;background:var(--card);cursor:pointer;font:500 .92rem var(--sans);transition:background .15s,border-color .15s,transform .1s}
  .btn:hover:not(:disabled){background:#1A1A20;border-color:var(--line-hi)}
  .btn:active:not(:disabled){transform:scale(.98)}
  .btn:disabled{opacity:.4;cursor:default}
  .btn.primary{background:var(--accent);border-color:var(--accent);color:#0B0B10;font-weight:600}
  .btn.primary:hover:not(:disabled){background:#9A9BFA}
  .btn.ghost{background:transparent;color:var(--muted)}
  .btn.ghost:hover:not(:disabled){color:var(--text)}
  .actions{display:flex;flex-wrap:wrap;gap:.6rem}

  .view{display:grid;gap:1.1rem;justify-items:start}
  .intro{padding:.5rem 0;gap:1rem}
  .intro h4{font-size:1.35rem}
  .intro p{max-width:34rem;color:var(--muted)}
  .tags{display:flex;flex-wrap:wrap;gap:.4rem;margin:0;padding:0;list-style:none}
  .tag{padding:.2rem .55rem;border-radius:6px;background:var(--accent-soft);color:var(--accent);font:400 .72rem var(--mono)}

  .view.ask{justify-items:stretch}
  .meter{display:grid;gap:.4rem}
  .meter-top{display:flex;justify-content:space-between;font:400 .78rem var(--mono);color:var(--muted)}
  .meter-top b{color:var(--text);font-weight:500}
  .track{height:.45rem;border-radius:999px;background:var(--line);overflow:hidden}
  .track i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,var(--accent),#34D399);transition:width .5s cubic-bezier(.2,.7,.2,1)}
  .qnum{font:500 .78rem var(--mono);color:var(--accent)}
  .question{min-height:3.4rem;font-size:clamp(1.15rem,3.6cqw,1.5rem);line-height:1.35;font-weight:600}
  .answers{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}
  .ans{display:grid;gap:.15rem;justify-items:center;align-content:center;min-height:3.4rem;padding:.5rem .4rem;border:1px solid var(--line);border-radius:12px;
    background:var(--card);cursor:pointer;font:500 .92rem var(--sans);text-align:center;transition:background .15s,border-color .15s,transform .1s}
  .ans:hover{background:#1A1A20;border-color:var(--line-hi)}
  .ans:active{transform:scale(.97)}
  .ans kbd{font:400 .68rem var(--mono);color:var(--muted)}
  .ans[data-a="yes"]{border-color:rgba(52,211,153,.35)}
  .ans[data-a="no"]{border-color:rgba(248,113,113,.35)}
  .ans[data-a="unknown"]{grid-column:1/-1}
  @container (min-width:34rem){
    .answers{grid-template-columns:repeat(5,1fr)}
    .ans[data-a="unknown"]{grid-column:auto}
  }
  .row{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
  .hint{font:400 .75rem/1.5 var(--mono);color:var(--muted)}

  .cands{border:1px solid var(--line);border-radius:12px;background:var(--bg)}
  .cands summary{cursor:pointer;list-style:none;display:flex;gap:.6rem;padding:.75rem .9rem;font:500 .82rem var(--mono);color:var(--muted);transition:color .2s}
  .cands summary::-webkit-details-marker{display:none}
  .cands summary::before{content:"+";color:var(--accent)}
  .cands[open] summary::before{content:"\\2212"}
  .cands summary:hover{color:var(--text)}
  .cands ol{margin:0;padding:0 .9rem .8rem;list-style:none;display:grid;gap:.3rem;max-height:15rem;overflow-y:auto;scrollbar-width:thin}
  .cands li{position:relative;display:flex;justify-content:space-between;gap:1rem;padding:.3rem .55rem;border-radius:6px;font-size:.85rem;overflow:hidden}
  .cands li i{position:absolute;inset:0 auto 0 0;background:var(--accent-soft);transition:width .4s cubic-bezier(.2,.7,.2,1);z-index:0}
  .cands li span{position:relative;z-index:1}
  .cands li.more{color:var(--muted);font-size:.78rem}
  .cands li .pc{font:400 .75rem var(--mono);color:var(--muted)}

  .guess,.top3{justify-items:stretch}
  .result{display:grid;gap:1rem}
  @container (min-width:40rem){.result{grid-template-columns:minmax(0,15rem) 1fr;align-items:center;gap:1.75rem}}
  .bike{color:var(--accent);padding:.75rem;border:1px solid var(--line);border-radius:14px;background:var(--bg)}
  .bike svg{display:block;width:100%;height:auto}
  .eyebrow{font:500 .75rem var(--mono);color:var(--accent);letter-spacing:.06em}
  .name{font-size:clamp(1.4rem,4.5cqw,1.9rem);line-height:1.15;margin:.2rem 0 .6rem}
  .name:focus{outline:none}
  .twins{margin-top:.4rem;font-size:.85rem}
  .ficha{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem 1.25rem;margin:.9rem 0 0}
  .ficha div{display:grid;gap:.1rem;padding-bottom:.45rem;border-bottom:1px solid var(--line)}
  .ficha dt{font:400 .7rem var(--mono);color:var(--muted)}
  .ficha dd{margin:0;font-weight:500;font-size:.95rem}
  .win{padding:.7rem .9rem;border-left:2px solid var(--ok);border-radius:0 8px 8px 0;background:rgba(52,211,153,.07)}
  .picks{display:grid;gap:.6rem}
  .pick{display:grid;grid-template-columns:5.5rem minmax(0,1fr) auto;gap:.9rem;align-items:center;padding:.7rem .9rem;border:1px solid var(--line);border-radius:12px;background:var(--bg)}
  .pick .bike{padding:.3rem;border:0;background:none}
  .pick b{display:block;font-weight:600}
  .pick small{color:var(--muted);font:400 .75rem var(--mono)}
  @media (max-width:30rem){.pick{grid-template-columns:4rem minmax(0,1fr)}.pick .btn{grid-column:1/-1}}
`;
