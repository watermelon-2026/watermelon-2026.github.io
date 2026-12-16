"use strict";
const cases=window.TYPE_CASES, $=s=>document.querySelector(s);
const ui=Object.fromEntries("all saved saved-count query random facets clear sort gallery-title count gallery empty empty-note empty-reset detail about-link".split(" ").map(id=>[id,$("#"+id)]));
const groups=[["use","应用场景"],["type","字的角色"],["tags","设计手法"]];
const key="type-atlas:bookmarks:v1"; let saved=new Set();
try{const ids=JSON.parse(localStorage.getItem(key));if(Array.isArray(ids))saved=new Set(ids.filter(id=>cases.some(x=>x.id===id)));}catch{}
const filter={use:"",type:"",tags:""};let page="all",shown=[],current=null,prior=null;
function e(tag,cls,t){const n=document.createElement(tag);if(cls)n.className=cls;if(t!=null)n.textContent=t;return n;}
function b(t,cls,f){const n=e("button",cls,t);n.type="button";n.onclick=f;return n;}
function refresh(){
 ui["saved-count"].textContent=saved.size||"";
 document.querySelectorAll("[data-save]").forEach(n=>{const active=saved.has(n.dataset.save);n.setAttribute("aria-pressed",String(active));n.setAttribute("aria-label",(active?"取消收藏：":"收藏：")+cases.find(x=>x.id===n.dataset.save).title);n.textContent=n.classList.contains("action")?(active?"★ 已收藏":"☆ 收藏"):(active?"★":"☆")});
}
function bookmark(id){if(saved.has(id))saved.delete(id);else saved.add(id);try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}if(page==="saved"){render();if(current)prior=ui.saved;}refresh();}
function sample(x){
 const f=e("div","specimen "+x.theme),words=e("div","sample-words");f.setAttribute("aria-hidden","true");
 for(const t of x.lines){const row=e("span",null,t);if(x.theme==="ink"){const c=[...t];row.textContent=c.slice(0,2).join("");row.append(e("b",null,c[2]),document.createTextNode(c.slice(3).join("")))}words.append(row)}
 f.append(e("div","sample-k",x.kicker),words,e("div","sample-m",x.micro));return f;
}
function card(x){
 const a=e("article","card"),open=b("","card-open",()=>openItem(x,true)),foot=e("div","card-foot"),save=b("☆","save",()=>bookmark(x.id));
 save.dataset.save=x.id;open.append(sample(x),e("span","card-title",x.title));foot.append(e("span",null,String(x.no).padStart(2,"0")+" / "+x.type+" · "+x.tags.slice(0,2).join(" · ")),save);a.append(open,e("p","card-note",x.note),foot);return a;
}
function render(){
 const terms=ui.query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 shown=cases.filter(x=>(page==="all"||saved.has(x.id))&&groups.every(([k])=>!filter[k]||[].concat(x[k]).includes(filter[k]))&&terms.every(t=>[x.title,x.note,x.method,x.apply,x.type,...x.use,...x.tags,...x.lines].join(" ").toLowerCase().includes(t)));
 if(ui.sort.value==="new")shown.sort((a,b)=>b.no-a.no);
 if(ui.sort.value==="name")shown.sort((a,b)=>a.title.localeCompare(b.title,"zh-CN"));
 ui["gallery-title"].textContent=page==="all"?"全部案例":"我的收藏";ui.count.textContent=shown.length+" 个案例";ui.gallery.replaceChildren(...shown.map(card));
 ui.empty.hidden=shown.length>0;ui["empty-note"].textContent=page==="saved"&&!saved.size?"点任意案例旁的星标，就能在这里找到它。":"试试换个关键词，或清除一个筛选。";
 ui.random.disabled=!shown.length;ui.clear.hidden=!terms.length&&!Object.values(filter).some(Boolean);
 document.querySelectorAll("[data-facet]").forEach(n=>n.setAttribute("aria-pressed",String(filter[n.dataset.facet]===n.dataset.value)));
 for(const k of ["all","saved"])ui[k].setAttribute("aria-pressed",String(k===page));refresh();
}
function reset(){for(const k of Object.keys(filter))filter[k]="";ui.query.value="";ui.sort.value="curated";render()}
for(const [k,label] of groups){
 const fs=e("fieldset","facet"),chips=e("div","chips");
 fs.append(e("legend",null,label),chips);
 for(const v of ["",...new Set(cases.flatMap(x=>x[k]))]){const n=b(v||"全部","chip",()=>{filter[k]=filter[k]===v?"":v;render()});n.dataset.facet=k;n.dataset.value=v;chips.append(n)}
 ui.facets.append(fs);
}
function frame(label){
 if(!ui.detail.open)prior=document.activeElement;
 const h=e("div","d-head"),close=b("×","close",()=>ui.detail.close());close.setAttribute("aria-label","关闭详情");
 h.append(e("p",null,label),close);ui.detail.replaceChildren(h);return close;
}
function reveal(close){if(!ui.detail.open)ui.detail.showModal();close.focus();}
function openItem(x,write){
 current=x.id;
 const close=frame("设计拆解 / "+String(x.no).padStart(2,"0")),wrap=e("div","d-body"),copy=e("div","d-text"),title=e("h2",null,x.title);
 title.id="detail-title";copy.append(title,e("p",null,x.note));
 for(const [k,v] of [["怎么做",x.method],["适合用在哪里",x.apply],["设计手法",x.tags.join(" · ")]])copy.append(e("h3",null,k),e("p",null,v));
 copy.append(e("h3",null,"参考笔记"),e("p","source",x.source+" 页面字样与背景为原创排版练习，非原片截图。"));
 const actions=e("div","d-actions"),save=b("收藏","action",()=>bookmark(x.id));save.dataset.save=x.id;
 const share=b("复制案例链接","action",async()=>{const url=new URL(location.href);url.hash="case="+x.id;try{await navigator.clipboard.writeText(url.href);share.textContent="已复制";}catch{const input=e("input");input.readOnly=true;input.value=url.href;input.setAttribute("aria-label","案例链接");actions.append(input);input.select();}});
 actions.append(save,share);copy.append(actions);wrap.append(sample(x),copy);ui.detail.append(wrap);
 if(write&&location.hash!=="#case="+x.id)history.replaceState(null,"","#case="+x.id);
 reveal(close);refresh();
}
function about(ev){ev.preventDefault();current=null;const close=frame("TYPE ATLAS / 01"),wrap=e("div","d-body about"),title=e("h2",null,"这里收集的是排字方法");title.id="detail-title";wrap.append(title,e("p",null,"第一批案例来自《字体设计收集》的观察笔记。每张卡片用新字样和新画面重新演示一种手法，不提供字体或视频下载。"),e("p",null,"可以按应用场景、字的角色、设计手法交叉筛选。收藏只保存在当前浏览器，不需要登录。"));ui.detail.append(wrap);reveal(close);}
function route(){const id=location.hash.match(/^#case=([a-z-]+)$/)?.[1],x=cases.find(d=>d.id===id);if(x)openItem(x,false);else if(ui.detail.open)ui.detail.close();}
ui.detail.addEventListener("close",()=>{if(current&&location.hash==="#case="+current)history.replaceState(null,"",location.pathname+location.search);current=null;if(prior instanceof HTMLElement&&prior.isConnected)prior.focus({preventScroll:true});});
ui.detail.addEventListener("click",ev=>{if(ev.target!==ui.detail)return;const r=ui.detail.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)ui.detail.close()});
for(const p of ["all","saved"])ui[p].onclick=()=>{if(p!==page){page=p;reset();}};
ui.query.oninput=render;ui.clear.onclick=reset;ui.sort.onchange=render;
ui["empty-reset"].onclick=()=>{page="all";reset()};ui["about-link"].onclick=about;
ui.random.onclick=()=>{if(shown.length)openItem(shown[Math.floor(Math.random()*shown.length)],true)};
window.addEventListener("hashchange",route);render();route();

