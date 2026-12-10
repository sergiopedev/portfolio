export const STYLES = /* css */ `
  :host{--ok:#34D399;--warn:#FBBF24;--bad:#F87171;--ink-hi:rgba(255,255,255,.6)}
  .shell{container-type:inline-size}
  .calc{display:grid;gap:1rem;padding:1rem;border:1px solid var(--line);border-radius:16px;background:#0C0C10;transition:border-color .2s}
  :host(:focus-within) .calc{border-color:rgba(139,140,248,.45)}
  @container (min-width:46rem){.calc{grid-template-columns:17rem minmax(0,1fr);gap:1.5rem;padding:1.25rem}}

  .bar{grid-column:1/-1}
  .input{display:grid;gap:.75rem;align-content:start}
  .display{display:block;min-height:3rem;padding:.4rem .75rem;border:1px solid var(--line);border-radius:12px;background:var(--bg);
    font:500 1.5rem/2.2rem var(--mono);text-align:right;white-space:nowrap;overflow-x:auto;scrollbar-width:none}
  .display::-webkit-scrollbar{display:none}
  .display.ph{color:var(--muted)}
  .result{margin:-.25rem 0 0;min-height:1.4rem;text-align:right;font:500 .95rem var(--mono);color:var(--ok)}
  .keys{display:grid;grid-template-columns:repeat(4,1fr);gap:.4rem}
  .key{min-height:2.75rem;border:1px solid var(--line);border-radius:10px;background:var(--card);cursor:pointer;
    font:500 1.05rem var(--mono);transition:background .15s,border-color .15s,transform .1s}
  .key:hover{background:#1A1A20;border-color:var(--line-hi)}
  .key:active{transform:scale(.96)}
  .key.op{color:var(--accent)}
  .key.eq{background:var(--accent);border-color:var(--accent);color:#0B0B10;font-weight:600}
  .key.eq:hover{background:#9A9BFA}
  .key.wide{grid-column:span 2}
  .hint{margin:0;font:400 .75rem/1.5 var(--mono);color:var(--muted)}
  .chips{display:flex;flex-wrap:wrap;gap:.4rem}
  .chip{padding:.3rem .65rem;border:1px solid var(--line);border-radius:999px;background:transparent;cursor:pointer;
    font:400 .78rem var(--mono);color:var(--muted);transition:color .15s,border-color .15s}
  .chip:hover{color:var(--text);border-color:var(--line-hi)}

  .stage{display:grid;gap:.9rem;align-content:start;min-width:0}
  .viewport{container-type:inline-size;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;
    border:1px solid var(--line);border-radius:12px;background:var(--bg);padding:1rem .5rem;min-height:12rem;
    display:grid;align-items:start;scroll-behavior:smooth}
  .grid{--cell:clamp(1.2rem,calc((100cqw - 1rem) / var(--cols,8)),2.5rem);
    display:grid;grid-template-columns:repeat(var(--cols,8),var(--cell));grid-template-rows:repeat(var(--rows,4),calc(var(--cell) * 1.25));
    width:max-content;margin-inline:auto;font:500 calc(var(--cell) * .78)/1 var(--mono)}
  .c{display:grid;place-items:center;position:relative;white-space:nowrap;border-radius:.3em;
    transition:background .25s,color .25s,box-shadow .25s}
  .c.active{background:var(--accent-soft);box-shadow:inset 0 0 0 1px rgba(139,140,248,.5)}
  .c.dim{opacity:.4}
  .c.t1{color:var(--ink-hi)}
  .c.comma::after{content:",";position:absolute;right:-.12em;bottom:.04em;color:var(--text)}
  .r-carry,.r-borrow{font-size:.62em;font-weight:600;align-self:end;color:var(--accent)}
  .r-borrow{color:var(--warn)}
  .r-partial,.r-product,.r-remainder{color:var(--ink-hi)}
  .r-result{color:var(--text)}
  .r-sign,.r-symbol{color:var(--muted)}
  .r-symbol{font-size:1.1em}
  .r-aux{justify-content:start;justify-items:start;font-size:.62em;color:var(--muted);padding-left:.4em}
  .r-error{justify-content:start;color:var(--bad);padding-inline:.4em}
  .ln{pointer-events:none}
  .ln.under{border-bottom:2px solid var(--ink-hi)}
  .ln.over{border-top:2px solid var(--ink-hi)}
  .ln.left{border-left:2px solid var(--ink-hi)}

  .explain{margin:0;min-height:3.2em;padding:.7rem .9rem;border-left:2px solid var(--accent);border-radius:0 8px 8px 0;
    background:rgba(139,140,248,.06);font-size:.95rem;line-height:1.55}
  .explain.error{border-left-color:var(--bad);background:rgba(248,113,113,.07)}

  .controls{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .6rem}
  .ctl{display:grid;place-items:center;width:2.75rem;height:2.75rem;border:1px solid var(--line);border-radius:10px;
    background:var(--card);cursor:pointer;color:var(--text);transition:background .15s,opacity .15s}
  .ctl:hover:not(:disabled){background:#1A1A20}
  .ctl:disabled{opacity:.35;cursor:default}
  .ctl.play{background:var(--accent);border-color:var(--accent);color:#0B0B10}
  .ctl.play:hover:not(:disabled){background:#9A9BFA}
  .ctl svg{width:1.15rem;height:1.15rem;fill:currentColor}
  .ctl svg.st{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .scrub{flex:1 1 8rem;min-width:6rem;accent-color:var(--accent);height:2.75rem}
  .count{font:400 .78rem var(--mono);color:var(--muted);min-width:7.5ch;text-align:right}
  .speed{height:2.75rem;padding:0 .6rem;border:1px solid var(--line);border-radius:10px;background:var(--card);
    font:400 .85rem var(--mono);color:var(--text);cursor:pointer}
  .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;
