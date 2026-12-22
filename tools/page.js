/* 部品：目印。中身から作るので、前後に文章や写真が増えても同じ段落を指し続ける */
function hash(t){var h=5381;t=String(t);for(var i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)}
function mark(n,t){if(n&&n.nodeType)n.setAttribute("data-b",hash(t));return n}
/* ───────── 段（どの会社も、この並びと名前で固定） ───────── */
var SECS=[["overview","概要","Overview"],["business","事業","Business"],["results","業績","Results"],["dividend","配当","Dividend"],["price","株価","Share price"],["peers","比較","Peers"],["outlook","注目点","Outlook"]];
var SNAME={};SECS.forEach(function(s){SNAME[s[0]]=s[1]});
var TSEC={segments:"results",annual:"results",cash:"dividend",payout:"dividend",dividends:"dividend",prices:"price",targets:"price",scenarios:"price",peers:"peers",budget:"peers"};
function tsec(c,k){var t=(c.tables||{})[k]||{};return SNAME[t.section]?t.section:TSEC[k]||"results"}
/* 原稿を小見出しごとに切り分け、段へ振り分ける。section が無いv1の原稿は、中の表と章の順から推定 */
function chunks(c){
  if(c._ch)return c._ch; var out=[],A=(c.article||{}).chapters||[],prev="business";
  A.forEach(function(ch,ci){var cur_=null,first=true;(ch.blocks||[]).forEach(function(b){
    if(b.type==="heading"||!cur_){cur_={h:b.type==="heading"?b:null,sec:SNAME[b.section]?b.section:null,blocks:[],ch:first?ch.title:null};first=false;out.push(cur_);if(b.type==="heading")return}
    cur_.blocks.push(b);}); });
  var lastCh=A.length>2?A[A.length-1].title:null;
  out.forEach(function(k){
    if(!k.sec){var t=k.blocks.find(function(b){return b.type==="table"}); k.sec=t?tsec(c,t.ref):(k.ch&&k.ch===lastCh)?"outlook":k.ch&&/配当/.test(k.ch)?"dividend":k.ch&&/株価/.test(k.ch)?"price":prev}
    prev=k.sec;
  });
  Object.defineProperty(c,"_ch",{value:out}); return out;
}

/* 部品：本文（太字は strong の配列か **印**。用語は最初の1回だけ点線） */
function words(b,used){
  var out=[],S=(b.strong||[]).filter(Boolean).map(function(w){return w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}),re=S.length?new RegExp("("+S.join("|")+")"):null;
  String(b.text||"").split(/\*\*(.+?)\*\*/).forEach(function(p,i){
    if(i%2)out.push(el("strong",{},rich(p,used)));
    else (re?p.split(re):[p]).forEach(function(q,j){if(q)out.push(j%2?el("strong",{},rich(q,used)):rich(q,used))});
  }); return out;
}
function para(c,b,used){
  if(b.type==="note")return el("p",{class:"note",css:"margin:-14px 0 24px"},words(b,used));
  return el("div",{class:"para"+(b.kind==="筆者の見方"?" op":b.kind==="試算"?" es":"")+(b.lead?" lead":"")},b.kind&&el("div",{},kindTag(b.kind)),el("p",{},words(b,used)),sources(c,b.source_ids));
}

/* 部品：写真 */
function openPhoto(c,k,ks){
  ks=ks.filter(function(x){return (c.images||{})[x]});
  var show=function(i){return function(sc,bar,s){
    var im=c.images[ks[i]],p=safeUrl(im.page_url);
    sc.append(el("figure",{class:"big"},pic(im,{link:true,eager:true,full:true}),el("h2",{},im.name),el("figcaption",{},im.caption&&el("p",{},im.caption),p&&el("a",{href:p,target:"_blank",rel:"noopener noreferrer"},"画像の出典ページ"))));
    step(bar,"前の写真",ks[i-1]&&c.images[ks[i-1]].name,"",function(){s.render(show(i-1))}); step(bar,"次の写真",ks[i+1]&&c.images[ks[i+1]].name,"r",function(){s.render(show(i+1))});
    return c.code+" "+c.name+"　写真";
  }}; open(show(Math.max(0,ks.indexOf(k))));
}
function tile(c,k,ks,eager){ // 写真の枠。読めないときは、枠ごと出典ページへのリンクに変わる
  var im=c.images[k],cap=function(){return el("span",{class:"cap"},im.name)},b;
  b=el("button",{type:"button",on:function(){openPhoto(c,k,ks)}},pic(im,{eager:eager,fail:function(){
    var p=safeUrl(im.page_url); if(p&&b.isConnected)b.replaceWith(el("a",{href:p,target:"_blank",rel:"noopener noreferrer"},pic({name:im.name,page_url:p},{hint:true}),cap()));
  }}),cap()); return b;
}
function figure(c,k,b){ // 本文中の1枚。画像が無い間は、場所を取らない1行のリンクになる
  var im=(c.images||{})[k]; if(!im)return null;
  var p=safeUrl(im.page_url),f,src=function(t){return p&&el("a",{href:p,target:"_blank",rel:"noopener noreferrer"},t)},cap=b.caption||im.caption;
  var none=function(){return el("figure",{class:"fig none"},el("figcaption",{},el("b",{},im.name)," ",src("写真を出典ページで見る")))};
  if(!safeUrl(im.image_url,true))return none();
  f=el("figure",{class:"fig"},el("button",{type:"button","aria-label":im.name+"を拡大",on:function(){openPhoto(c,k,[k])}},pic(im,{fail:function(){if(f.isConnected)f.replaceWith(none())}})),el("figcaption",{},el("b",{},im.name)," ",cap?cap+" ":"",src("出典")));
  return f;
}

/* ───────── 部品：仕組みの図（diagrams のデータから描く） ───────── */
var DC=["var(--sector)","#9fb9d9","#8fcdbb","#f0b196","#cbb0de","#c9ced6"];
var DG={
  split:function(d){var mx=Math.max.apply(0,d.to.map(function(x){return x.value||0}))||1;
    return el("div",{class:"split",css:"--n:"+d.to.length},el("div",{class:"root"},d.from.label),el("div",{class:"fork"}),d.to.map(function(x,i){var s=Math.max(62,Math.sqrt((x.value||0)/mx)*136);
      return el("div",{class:"out"},el("div",{class:"sq",css:"width:"+s+"px;height:"+s+"px;background:"+DC[i%6]},el("span",{},(x.prefix||"")+fmt(x.value),el("small",{},x.unit||d.unit||""))))}),d.to.map(function(x){return el("div",{class:"lb"},el("b",{},x.label),x.text&&el("span",{},x.text))}))},
  steps:function(d,c){var im=d.items.some(function(x){return x.image});
    return el("ol",{class:"steps"+(im?"":" plain")},d.items.map(function(x,i){var m=x.image&&(c.images||{})[x.image];return el("li",{},m&&pic(m,{fail:function(){}}),el("span",{class:"no"},String(i+1)),el("b",{},x.label),x.text&&el("span",{class:"tx"},x.text))}))},
  share:function(d){var mx=d.max||100;return el("div",{class:"shr"},d.items.map(function(x,i){return el("div",{},el("b",{},x.label),el("span",{class:"n"},(x.prefix||"")+fmt(x.value),el("small",{css:"font-size:13px"},d.unit||"%")),el("span",{class:"t"},el("i",{css:"width:"+Math.min(100,x.value/mx*100)+"%;background:"+DC[i%6]})))}))},
  dots:function(d){return el("div",{class:"dots",css:"--n:"+Math.min(3,d.items.length)},d.items.map(function(x,i){var g=el("span",{class:"g"});for(var n=0;n<100;n++)g.append(el("i",{class:n<Math.round(x.value)?"on":null}));
    return el("div",{css:"--c:"+(d.items.length>1&&i?"#5f7fa6":"#0f8a6d")},el("b",{},x.label),el("span",{class:"n"},(x.prefix||"")+fmt(x.value),el("small",{css:"font-size:13px"},d.unit||"")),g)}))},
  stack:function(d){var T=d.items.reduce(function(a,x){return a+(x.value||0)},0)||1;return el("div",{},el("div",{class:"stk"},d.items.map(function(x,i){return el("i",{css:"width:"+x.value/T*100+"%;background:"+(x.todo?"repeating-linear-gradient(135deg,#9db0c8 0 2px,#fff 2px 7px)":DC[i%6])})})),
    el("div",{class:"stl"},d.items.map(function(x,i){return el("div",{},el("i",{css:"background:"+(x.todo?"repeating-linear-gradient(135deg,#9db0c8 0 2px,#fff 2px 5px)":DC[i%6])}),el("b",{},x.label+" "+fmt(x.value)+(d.unit||"")),x.text&&" "+x.text)})))},
  bridge:function(d){var y=0,lo=0,hi=0,P=d.items.map(function(x){var a=y;y+=x.value;lo=Math.min(lo,y);hi=Math.max(hi,y);return [a,y]}),w=hi-lo||1,X=function(v){return (v-lo)/w*100},g=el("div",{class:"brg",css:"--z:"+X(0)+"%"}),sg=function(v){return (v>0?"+":"")+fmt(v)};
    d.items.forEach(function(x,i){add(g,[el("span",{},x.label),el("span",{class:"t"},el("i",{css:"left:"+X(Math.min(P[i][0],P[i][1]))+"%;width:"+Math.abs(x.value)/w*100+"%;background:"+(x.value<0?"#d9622b":"#2f6db5")})),el("span",{class:"v num"},sg(x.value))])});
    y=Math.round(y*100)/100; add(g,[el("b",{class:"tot"},d.total_label||"差し引き"),el("span",{class:"t tot"},el("i",{css:"top:8px;left:"+X(Math.min(0,y))+"%;width:"+Math.abs(y)/w*100+"%;background:var(--ink)"})),el("span",{class:"v num tot"},(d.total_prefix||"")+sg(y))]);return g}
};
function diagram(c,d,k){
  if(!d||!DG[d.type])return null; var body;try{body=DG[d.type](d,c)}catch(e){return null}
  return el("figure",{class:"data","data-a":k&&"d:"+k},el("h4",{},d.title,(d.kinds||[]).map(kindTag)),el("div",{class:"dg"},body),d.note&&el("p",{class:"note"},d.note),sources(c,d.source_ids));
}
function dataBlock(c,k){var t=c.tables[k];return el("div",{class:"data","data-a":"t:"+k,"data-n":t.title},el("h4",{},t.title,kindsOf(t).map(kindTag)),tableFull(c,t))}

/* ───────── 部品：決まった位置に出す数字 ───────── */
function facts(c){ // 全社共通。ここに並べた順で、概要にも比較表にも出る
  if(c._f)return c._f;
  var o=c.overview||{},t=(c.tables||{}).annual,last=null,kj=-1;
  if(t){kj=t.columns.indexOf("区分");t.rows.forEach(function(r){if(kj<0||r[kj]==="実績")last=r});}
  var get=function(n){if(!t)return {};var j=t.columns.findIndex(function(x){return unit(x).n===n});return j<0?{}:{v:last&&last[j],u:unit(t.columns[j]).u,s:t.rows.map(function(r){return {v:r[j],f:kj>=0&&/予想/.test(r[kj])}})}};
  var pd=t&&last?last[0]+"年"+t.columns[0]:"",rk=function(d){d.rank=true;return d};
  var g=[
    {k:"実績",when:pd,cells:[["売上高",rk(get("売上高"))],["営業利益",rk(get("営業利益"))],["純利益",rk(get("純利益"))]]},
    {k:"会社予想",when:period(o.forecast_period),cells:[["1株利益",{v:o.forecast_eps_jpy,u:"円"}],["1株配当",{v:o.forecast_dps_jpy,u:"円"}],["配当利回り",{v:o.forecast_yield_pct,u:"%",rank:true}]]},
    {k:"実績",when:jdate(o.price_date||c.as_of)+" 終値",cells:[["株価",{v:o.close_jpy,u:"円"}]]}
  ]; Object.defineProperty(c,"_f",{value:g}); return g;
}
var RK={};
function rank(gi,xi,d){ // 図鑑の中での順位。同じ単位の会社が5社そろうと出る
  if(!d.rank||!isN(d.v))return null; var key=gi+"-"+xi+d.u;
  var a=RK[key]||(RK[key]=LIST.map(function(c){return facts(c)[gi].cells[xi][1]}).filter(function(x){return isN(x.v)&&x.u===d.u}).map(function(x){return x.v}).sort(function(p,q){return q-p}));
  return a.length<5?null:a.length+"社中"+(a.indexOf(d.v)+1)+"位";
}
function bankFacts(c,g){
 if(!c.tables||!c.tables.annual||c.tables.annual.columns[2]!=="経常収益（億円）")return g;
 var rows=c.tables.annual.rows,last=rows.filter(function(r){return r[1]==="実績"}).pop();
 if(!last)return g;
 var cells=["経常収益","経常利益"].map(function(n,i){return [n,{v:last[i+2],u:"億円",s:rows.map(function(r){return {v:r[i+2],f:r[1]==="会社予想"}})}]});
 return Object.assign({},g,{cells:cells.concat([g.cells[2]])});
}
function figs(c){
  return el("section",{class:"wrap","data-a":"t:_figs","data-n":"主な数字","aria-label":"主な数字"},facts(c).map(function(g,gi){if(gi===0)g=bankFacts(c,g);
    return el("div",{class:"grp"},el("div",{class:"gh"},kindTag(g.k),el("span",{},g.when)),
      el("dl",{class:"cells"},g.cells.map(function(x,xi){var d=x[1],mx=d.s?Math.max.apply(0,d.s.map(function(q){return q.v||0})):0,r=rank(gi,xi,d);
        return el("div",{class:"cell",css:"--bar:"+mcol(x[0])},el("dt",{},label(x[0])),el("dd",{},fmt(d.v),d.v!=null&&el("small",{},d.u)),r&&el("dd",{class:"rank"},r),
          mx>0&&el("dd",{class:"spark","aria-hidden":"true"},d.s.map(function(q){return el("i",{class:q.f?"b f":"",css:"position:static;height:"+Math.max(0,(q.v||0)/mx*100)+"%"})})))}),
        gi===2&&el("div",{css:"grid-column:2/4;align-self:end;text-align:right"},el("button",{type:"button",class:"lnk",on:function(){openIndex({mode:"num"})}},"この数字を全社で比べる"))));
  }));
}

/* ───────── 部品：この会社の顔（冒頭の写真・ひとこと・意外な数字） ───────── */
function catchOf(c){var o=c.overview||{};return o.catch||o.headline||(c.article||{}).title||""}
function spotOf(c,k){ // see / at の行き先。表・図・小見出しのid・段の名前の順に探す
  if(!k)return null; var T=(c.tables||{})[k],D=(c.diagrams||{})[k],h=null;
  if(T)return {k:"t:"+k,n:T.title,s:"s:"+tsec(c,k)}; if(D)return {k:"d:"+k,n:D.title,s:"s:business"};
  chunks(c).forEach(function(x){if(x.h&&x.h.id===k)h=x}); if(h)return {k:"h:"+k,n:h.h.text,s:"s:"+h.sec};
  return SNAME[k]?{k:"s:"+k,n:SNAME[k],s:"s:"+k}:null;
}
function points(c){ // overview.highlights。無ければ、強み・弱みの太字から作る
  var o=c.overview||{},R=c.traits||{}; if(o.highlights)return o.highlights.slice(0,4);
  return (R.strengths||[]).concat(R.weaknesses||[]).filter(function(x){return x.strong&&x.strong[0]&&/[0-9０-９]/.test(x.strong[0])&&x.kind!=="筆者の見方"}).slice(0,3).map(function(x){return {value:x.strong[0],text:x.text,see:x.see,source_ids:x.source_ids}});
}
function hero(c,root,ks){
  var P=points(c),a=ks.slice(0,3),b=ks.slice(3),t=catchOf(c),I=c.images||{};
  return el("div",{class:"hero wide","data-b":"hero"},
    el("div",{class:"mos m"+a.length},a.map(function(k){return tile(c,k,ks,true)})),
    el("div",{class:"say"},t&&el("h2",{},t),
      P.length?el("ul",{},P.map(function(x){var g=spotOf(c,x.see),im=I[x.image],inn=[im&&pic(im,{eager:true,fail:function(){}}),el("b",{},x.value),el("span",{},x.kind&&[kindTag(x.kind)," "],x.text)];
        return el("li",{},g?el("button",{type:"button",class:im?"wi":null,"aria-label":x.value+" "+x.text+"。"+g.n+"へ",on:function(){jump(root,g.k)}},inn):el("div",{class:im?"wi":null},inn))})):null,
      sources(c,[].concat.apply([],P.map(function(x){return x.source_ids||[]})),"この欄の出典")),
    b.length?el("div",{class:"more"},b.map(function(k){return tile(c,k,ks,true)})):null);
}

/* ───────── 部品：会社どうしのつながり（最上位の links から両方の会社に出る） ───────── */
var BYC={};LIST.forEach(function(c){BYC[c.code]=c});
var LINKS=(DB.links||[]).map(function(l){return Object.assign({},l,{members:(l.members||[]).filter(function(m){return BYC[m.code]})})}).filter(function(l){return l.members.length>1}); // 相手が収録されるまでは出ない
function linksOf(c){return LINKS.filter(function(l){return l.members.some(function(m){return BYC[m.code]===c})}).map(function(l){return Object.assign({},l,{me:l.members.filter(function(m){return BYC[m.code]===c})[0]})})}
function face(c,k){var o=c.overview||{};return (c.images||{})[k]||(c.images||{})[(o.product_refs||[])[0]]}
function related(c,l){
  var O=l.members.filter(function(m){return m.code!==l.me.code}),show=O.slice(0,4);
  var row=function(m,me){var x=BYC[m.code],lg=(x.images||{})[(x.overview||{}).logo_ref],inn=[pic(face(x,m.image),{fail:function(){}}),
      el("span",{class:"rt"},el("span",{class:"rn"},el("b",{},x.name),el("small",{class:"num"},me?"このページ":x.code),!me&&lg&&lg.image_url&&pic(lg,{fail:function(){}})),m.note&&el("span",{class:"rx"},m.note)),m.value!=null&&el("b",{class:"rv num"},fmt(m.value),m.unit&&el("small",{},m.unit))];
    return el("li",{css:"--sector:"+sector(x),class:me?"me":null},me?el("div",{},inn):el("button",{type:"button",on:function(){var g=spotOf(x,m.at);go(x,{k:g?g.k:"r:"+l.id,s:g?g.s:"r:"+l.id,n:l.title})}},inn))};
  return el("aside",{class:"rel","data-a":"r:"+l.id,"aria-label":l.title},el("div",{class:"rh"},l.type&&el("span",{},l.type),el("h4",{},l.title)),l.common&&el("p",{},l.common),
    el("ul",{},row(l.me,true),show.map(function(m){return row(m)})),
    O.length>show.length&&el("button",{type:"button",class:"lnk",on:function(){openIndex({link:l.id})}},"ほか"+(O.length-show.length)+"社も見る"),sources(c,l.me.source_ids));
}
function themes(c){
  var L=((c.overview||{}).themes||[]); if(!L.length)return null;
  return el("div",{class:"themes","data-b":"themes"},el("h3",{},"特徴"),el("ul",{},L.map(function(t){
    var O=LIST.filter(function(x){return x!==c&&((x.overview||{}).themes||[]).indexOf(t)>=0}); if(!O.length)return el("li",{class:"solo"},t);
    return el("li",{},el("button",{type:"button",class:"tag",on:function(){openIndex({theme:t})}},t,el("small",{},"同じ特徴 ほか"+O.length+"社")),el("div",{class:"mini"},O.slice(0,3).map(function(x){return el("button",{type:"button",css:"--sector:"+sector(x),on:function(){go(x,null)}},pic(face(x),{fail:function(){}}),el("span",{},x.name))})))})));
}

/* ───────── 画面：1社＝1本の続きもの ───────── */
function company(c){
  var o=c.overview||{},I=c.images||{},T=c.tables||{},A=c.article||{},P=c.profile||[],TR=c.traits||{},used={},shown={},ks=(o.product_refs||[]).filter(function(k){return I[k]});
  var root=el("article",{class:"co",css:"--sector:"+sector(c),"aria-label":c.name}); root._c=c;
  var by={};chunks(c).forEach(function(k){(by[k.sec]=by[k.sec]||[]).push(k);k.blocks.forEach(function(b){if(b.type==="table")shown[b.ref]=1})});
  var rest={};Object.keys(T).forEach(function(k){if(!shown[k]){var s=tsec(c,k);(rest[s]=rest[s]||[]).push(k)}});
  var has=function(s){return s==="overview"||by[s]||rest[s]};
  var trait=function(name,cls,L){return (L||[]).length?el("section",{class:cls},el("h3",{},name),el("ul",{},L.map(function(x){return el("li",{},x.kind&&el("div",{},kindTag(x.kind)),el("span",{},words(x,{})),el("div",{class:"row"},spotOf(c,x.see)&&el("button",{type:"button",class:"lnk",on:function(){jump(root,spotOf(c,x.see).k)}},spotOf(c,x.see).n+"へ"),sources(c,x.source_ids)))}))):null};
  /* つながりの札を、at で指定された場所のすぐ後ろへ。同じ札は1社に1回だけ */
  var links=linksOf(c),put={};
  var rel=function(box,id){var l=links.filter(function(x){return x.id===id&&!put[id]})[0];if(l){put[id]=1;box.append(mark(related(c,l),"r"+id))}};
  var inArt={};((A.chapters)||[]).forEach(function(ch){(ch.blocks||[]).forEach(function(b){if(b.type==="related")inArt[b.ref]=1})});
  var near=function(box,at){links.forEach(function(l){if(!inArt[l.id]&&(l.me.at||"business")===at)rel(box,l.id)})};
  add(root,[
    el("header",{class:"name"},el("div",{class:"wide"},el("div",{},el("div",{class:"code"},c.code),el("h1",{},c.name),el("div",{class:"ind"},c.industry)),logo(c))),
    el("nav",{class:"tabs","aria-label":c.name+"のページ内の移動"},el("div",{},SECS.map(function(s){return el("button",{type:"button","data-t":s[0],disabled:!has(s[0]),on:function(){jump(root,"s:"+s[0])}},s[1])}))),
    el("section",{"data-a":"s:overview","data-s":"overview"},
      hero(c,root,ks),
      mark(figs(c),"figs"),
      o.hook&&el("div",{class:"hook","data-b":"hook"},el("div",{class:"wrap"},el("p",{},o.hook),T[o.hook_table]&&el("button",{type:"button",on:function(){jump(root,"t:"+o.hook_table)}},"答えの表まで飛ぶ"))),
      el("div",{class:"wrap"},
        P.length?el("div",{class:"facts","data-b":"facts","data-a":"t:_profile","data-n":"基本情報"},el("h3",{},"基本情報"),el("dl",{},P.map(function(r){return el("div",{},el("dt",{},rich(r.label,{})),el("dd",{},r.kind&&[kindTag(r.kind)," "],fmt(r.value)))})),sources(c,[].concat.apply([],P.map(function(r){return r.source_ids||[]})),"基本情報の出典")):null,
        (TR.strengths||TR.weaknesses)?el("div",{class:"traits","data-b":"traits","data-a":"t:_traits","data-n":"強みと弱み"},trait("強み","good",TR.strengths),trait("弱み","weak",TR.weaknesses)):null,
        themes(c)))
  ]);
  var budget=(A.budget_example||[]).length?el("div",{class:"para es"},el("div",{},kindTag("試算")),A.budget_example.map(function(x){return el("p",{},words({text:x},used))})):null;
  SECS.slice(1).forEach(function(s){
    if(!has(s[0]))return; var K=by[s[0]]||[],w=el("div",{class:"wrap"}),head=K[0]&&K[0].ch;
    if(s[0]==="business"){ if(A.title&&A.title!==catchOf(c))w.append(mark(el("h3",{class:"title"},A.title),"title")); if(A.author_view)w.append(mark(el("div",{class:"para op"},el("div",{},kindTag("筆者の見方")),el("p",{},words({text:A.author_view},used))),"view"));
      var cov=I[A.cover_ref]; if(cov&&cov.image_url)add(w,figure(c,A.cover_ref,{})); }
    K.forEach(function(k,i){
      if(budget&&k.blocks.some(function(b){return b.ref==="targets"})){w.append(budget);budget=null}
      var d=el("section",{class:"chunk"},i&&k.ch?el("p",{class:"ct"},k.ch):null,k.h&&mark(el("h3",{"data-a":k.h.id&&"h:"+k.h.id},k.h.text),"h"+k.h.text)),n;
      k.blocks.forEach(function(b){
        if(b.type==="table"){if(T[b.ref]){d.append(mark(dataBlock(c,b.ref),"t"+b.ref));near(d,b.ref)}}
        else if(b.type==="diagram"){add(d,mark(diagram(c,b.ref?(c.diagrams||{})[b.ref]:b.data,b.ref),"d"+(b.ref||JSON.stringify(b.data))));if(b.ref)near(d,b.ref)}
        else if(b.type==="image")add(d,mark(figure(c,b.ref,b),"i"+b.ref));
        else if(b.type==="related")rel(d,b.ref);
        else if(b.type==="gallery"){var r=(b.refs||[]).filter(function(x){return I[x]});add(d,[mark(el("div",{class:"gals"},r.map(function(x){return tile(c,x,r)})),"g"+r.join()),b.caption&&el("p",{class:"note"},b.caption)])}
        else d.append(mark(para(c,b,used),"p"+b.text));
      }); if(k.h&&k.h.id)near(d,k.h.id); w.append(d);
    });
    (rest[s[0]]||[]).forEach(function(k){w.append(mark(dataBlock(c,k),"t"+k));near(w,k)}); near(w,s[0]);
    if(s[0]==="price"&&budget){w.append(budget);budget=null}
    root.append(el("section",{class:"sec","data-a":"s:"+s[0],"data-s":s[0]},el("div",{class:"band","data-b":"band-"+s[0]},el("div",{class:"wrap"},el("h2",{},s[1],el("small",{},s[2])),head&&el("p",{},head))),w));
  });
  var seen={};root.querySelectorAll("[data-b]").forEach(function(e){var k=e.dataset.b;seen[k]=(seen[k]||0)+1;if(seen[k]>1)e.dataset.b=k+"~"+seen[k]}); // 同じ文が2回出たら区別
  root.append(el("footer",{class:"foot wrap","data-b":"foot"},el("p",{},"基準日 "+jdate(c.as_of)),(c.origin||DB.origin)&&el("p",{},c.origin||DB.origin),sources(c,o.source_ids,"概要の数字の出典"),sources(c,Object.keys(c.sources||{}),"この会社の出典すべて")));
  return root;
}

/* ───────── 流れ：読み終えると次の会社が下に続く ───────── */
var app=$("#app"),nv=$("#nav"),cur=null,curEl=null,endEl=el("div",{class:"end"});
var tabH=function(){var t=curEl&&$(".tabs",curEl);return t?t.offsetHeight:44};
var topY=function(e){return e.getBoundingClientRect().top+scrollY};
function start(c,key){ // c を先頭にして流れを作り直す。key＝同じ項目の目印
  closePop();hidePill(); app.replaceChildren(company(c),endEl); curEl=null; more(true); see();
  var e=curEl,msg=null; if(!key||key==="top"){scrollTo(0,0)}else{
    var t=find(e,key.k); if(!t){t=find(e,key.s);msg="この会社に「"+key.n+"」はまだありません"}
    if(!t){scrollTo(0,0)}else scrollTo(0,topY(t)-tabH()-(key.k.indexOf("s:")===0?0:10));
    if(msg)pill(msg);
  }
  see();
}
var find=function(a,k){return a.querySelector('[data-a="'+k+'"]')};
function more(first){
  var a=app.querySelectorAll(".co"),n=LIST[LIST.indexOf(a[a.length-1]._c)+1];
  endEl.textContent=n?"":"図鑑はここまで。会社が増えると、この下に次の会社が続きます。";
  if(!first&&n&&endEl.getBoundingClientRect().top<innerHeight*3)app.insertBefore(company(n),endEl);
}
/* ページ内の移動。離れる前の場所は「戻る」に残す */
function jump(root,key){
  var e=key==="s:overview"?root:find(root,key); if(!e)return; var y=topY(e)-(e===root?0:tabH()+(/^[sh]:/.test(key)?0:10));
  leave(function(){scrollTo(0,y);see()},Math.abs(scrollY-y)<innerHeight*1.5);
}
/* いま見ている項目：表の上ならその表、そうでなければ段 */
function here(){
  if(!curEl||curEl.getBoundingClientRect().top>-innerHeight*.35)return "top";
  var L=innerHeight*.4,s=null,t=null; curEl.querySelectorAll("[data-a]").forEach(function(e){var r=e.getBoundingClientRect(),k=e.dataset.a;
    if(k.indexOf("s:")===0){if(r.top<=L)s=k}else if(k.indexOf("t:")===0&&((r.top<=L&&r.bottom>L)||(!t&&r.top>0&&r.top<innerHeight*.62)))t=e;});
  s=s||"s:overview"; return t?{k:t.dataset.a,s:s,n:t.dataset.n}:{k:s,s:s,n:SNAME[s.slice(2)]};
}
var want=null,wantY=0; // その表が無い会社をはさんでも、動かさずにめくる間は同じ項目を追い続ける
function turn(c){var k=want&&Math.abs(scrollY-wantY)<4?want:here();leave(function(){start(c,k)});want=k;wantY=scrollY}
function go(c,key){leave(function(){start(c,key)})}
function visit(c){closeAll(function(){go(c,null)})}

/* ───────── 部品：しおり（段落の目印＋その中の割合） ───────── */
function spot(){
  var y0=tabH()+4,a=null; app.querySelectorAll(".co").forEach(function(e){if(!a||e.getBoundingClientRect().top<=y0)a=e}); if(!a)return null;
  if(a.getBoundingClientRect().top>=-8)return {c:String(a._c.code),k:"top",n:"最初"};
  var B=a.querySelectorAll("[data-b]"),i=-1; B.forEach(function(e,j){if(e.getBoundingClientRect().top<=y0)i=j}); if(i<0)return {c:String(a._c.code),k:"top",n:"最初"};
  var r=B[i].getBoundingClientRect(),d=y0-r.top,S=B[i].closest("[data-s]"),q=S?S.getBoundingClientRect():r,pv=[];
  for(var j=i-1;j>=0&&pv.length<6;j--)pv.push(B[j].dataset.b);
  return {c:String(a._c.code),k:B[i].dataset.b,f:Math.min(1,d/r.height),x:Math.max(0,Math.round(d-r.height)),p:pv,s:S?S.dataset.s:null,g:(y0-q.top)/q.height,n:S?SNAME[S.dataset.s]:"末尾"};
}
function locate(a,m){ // しおり→縦位置。段落が消えていたら手前の段落、それも無ければ段の中の割合
  if(m.k==="top")return topY(a); var y0=tabH()+4,by=function(k){return a.querySelector('[data-b="'+k+'"]')},e=by(m.k);
  if(e)return topY(e)+e.offsetHeight*m.f+Math.min(m.x||0,60)-y0;
  for(var i=0;i<(m.p||[]).length;i++)if((e=by(m.p[i])))return topY(e)+e.offsetHeight-y0;
  e=m.s&&a.querySelector('[data-s="'+m.s+'"]'); return e?topY(e)+e.offsetHeight*(m.g||0)-y0:topY(a);
}
function restore(m){
  var c=BYC[m.c],a=null; if(!c)return false;
  app.querySelectorAll(".co").forEach(function(e){if(e._c===c)a=e}); if(!a){start(c,null);a=curEl}
  scrollTo(0,Math.round(locate(a,m))); see(); landY=scrollY; return true;
}

/* ───────── 部品：元の場所へ戻る（使うか、自分で戻るまで消えない） ───────── */
var spots=[],landY=0;
function keep(){try{localStorage.setItem("zukan-spots",JSON.stringify(spots))}catch(e){}}
function leave(move,near){ // 飛んだ先でほとんど読まずにまた飛んだときは、最初に読んでいた場所を残す
  var m=near?null:spot(),read=!spots.length||Math.abs(scrollY-landY)>innerHeight*.8;
  if(m&&read&&m.k!=="top"){spots.push(m);if(spots.length>20)spots.shift();keep();try{history.pushState({z:0,r:spots.length},"")}catch(e){hist=false}}
  move(); landY=scrollY; drawNav();
}
function comeBack(){var m=spots.pop();keep();if(m)restore(m);drawNav()}
function returnBtn(){var h=null;try{h=history.state}catch(e){} if(hist&&h&&h.r===spots.length&&!h.z)history.back();else comeBack()}
function arrived(){ // 自分でスクロールして元の場所に着いたら、戻るボタンは片づける
  var m=spots[spots.length-1]; if(!m||!curEl||String(cur.code)!==m.c||scrollY===landY)return;
  if(Math.abs(locate(curEl,m)-scrollY)<innerHeight*.4){spots.pop();keep();drawNav()}
}

var pillEl=null,pillT=0;
function hidePill(){if(pillEl){pillEl.remove();pillEl=null}clearTimeout(pillT)}
function pill(text){hidePill();pillEl=el("div",{class:"pill",role:"status"},text);document.body.append(pillEl);pillT=setTimeout(hidePill,3500)}

var tick=0,saveT=0,nowH="";
function see(){ // スクロールに合わせて、しおり帯・下の帯・現在の会社を更新
  tick=0; var L=innerHeight*.35,a=null; app.querySelectorAll(".co").forEach(function(e){if(!a||e.getBoundingClientRect().top<=L)a=e}); if(!a)return;
  if(a!==curEl){curEl=a;cur=a._c;document.documentElement.style.setProperty("--sector",sector(cur));document.title=cur.code+" "+cur.name+"｜企業図鑑";drawNav()}
  var act="overview",ss=a.querySelectorAll("[data-s]"); ss.forEach(function(s){var r=s.getBoundingClientRect(),b=a.querySelector('[data-t="'+s.dataset.s+'"]');b.style.setProperty("--p",Math.max(0,Math.min(1,(L-r.top)/r.height)).toFixed(3));if(r.top<=L)act=s.dataset.s});
  a.querySelectorAll("[data-t]").forEach(function(b){if(b.dataset.t===act)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current")});
  clearTimeout(saveT);saveT=setTimeout(save,400);
  var hd=null;a.querySelectorAll("h3[data-b]").forEach(function(h){if(h.getBoundingClientRect().top<=L)hd=h});
  var S=a.querySelector('[data-s="'+act+'"]'); hd=hd&&S.contains(hd)?hd.textContent:SNAME[act]; if(hd!==nowH){nowH=hd;var w=$(".now2",nv);if(w)w.textContent=hd}
  arrived(); more(false);
}
function save(){var m=spot();if(m)try{localStorage.setItem("zukan-place",JSON.stringify(m))}catch(e){}}
addEventListener("pagehide",save); document.addEventListener("visibilitychange",function(){if(document.hidden)save()});
addEventListener("scroll",function(){if(!tick&&!stack.length)tick=requestAnimationFrame(see)},{passive:true}); /* 画面の向きが変わって行の折り返しが変わっても、読んでいた段落に合わせ直す */
var W=innerWidth,held=null,heldT=0;
addEventListener("scroll",function(){if(innerWidth===W){clearTimeout(heldT);heldT=setTimeout(function(){if(innerWidth===W)held=spot()},150)}},{passive:true});
addEventListener("resize",function(){if(innerWidth!==W){W=innerWidth;if(held)restore(held)}else if(!stack.length)see()});
function drawNav(){ // 1本の帯に「戻る・現在地・一覧・前後の会社」を収める
  var i=LIST.indexOf(cur),p=LIST[i-1],n=LIST[i+1],m=spots[spots.length-1],mc=m&&BYC[m.c];
  if(m&&!mc){spots.pop();return drawNav()}
  nv.replaceChildren(el("div",{},
    m&&el("button",{type:"button",class:"ret",on:returnBtn,"aria-label":"元の場所へ戻る："+mc.name+" "+m.n},"戻る",el("small",{},(mc===cur?"":m.c+" ")+m.n)),
    el("button",{type:"button",class:"loc","aria-label":"いまの場所。もくじを開く",on:openToc},el("span",{},cur.code+" "+cur.name+" ▴"),el("small",{class:"now2"},nowH)),
    el("button",{type:"button",class:"idx",on:function(){openIndex()}},"一覧"),
    LIST.length>1&&el("button",{type:"button",class:"pn",disabled:!p,"aria-label":p?"前の会社 "+p.name:"前の会社はありません",on:function(){turn(p)}},"前へ",el("small",{class:"num"},p?p.code:"なし")),
    LIST.length>1&&el("button",{type:"button",class:"pn",disabled:!n,"aria-label":n?"次の会社 "+n.name:"次の会社はありません",on:function(){turn(n)}},"次へ",el("small",{class:"num"},n?n.code:"なし"))));
}

/* ───────── 面：もくじ（この会社の章と小見出し） ───────── */
function openToc(){
  var root=curEl,now=nowH;
  open(function(sc,bar,s){
    var hs=[];root.querySelectorAll("[data-s]").forEach(function(S){
      sc.append(el("button",{type:"button",class:"ts","aria-current":now===SNAME[S.dataset.s]?"true":null,on:function(){to("s:"+S.dataset.s)}},SNAME[S.dataset.s]));
      S.querySelectorAll("h3[data-b]:not(.title)").forEach(function(h){sc.append(el("button",{type:"button",class:"th","aria-current":now===h.textContent?"true":null,on:function(){to(null,h)}},h.textContent))});
    });
    function to(key,h){closeAll(function(){if(key)jump(root,key);else{var y=topY(h)-tabH()-14;leave(function(){scrollTo(0,y);see()},Math.abs(scrollY-y)<innerHeight*1.5)}})}
    s.after=function(){var e=$("[aria-current]",sc);if(e)sc.scrollTop=e.offsetTop-sc.clientHeight/3};
    return cur.code+" "+cur.name+"　もくじ";
  });
}

/* ───────── 面：一覧（写真で見る／数字で比べる／検索） ───────── */
var last={mode:"photo"};
function openIndex(opt){
  var st=Object.assign({mode:last.mode,ind:null,theme:null,link:null,sort:null,desc:true,q:""},opt);
  open(function(sc,bar,s){
    var lk=st.link&&LINKS.filter(function(l){return l.id===st.link})[0];
    var has=function(c,t){return ((c.overview||{}).themes||[]).indexOf(t)>=0},inds={},ths={},norm=function(x){return String(x).normalize("NFKC").toLowerCase().replace(/\s/g,"")};
    LIST.forEach(function(c){inds[indKey(c)]=(inds[indKey(c)]||0)+1;((c.overview||{}).themes||[]).forEach(function(t){ths[t]=(ths[t]||0)+1})});
    var modes=el("div",{class:"modes"},[["photo","写真で見る"],["num","数字で比べる"]].map(function(m){return el("button",{type:"button","data-m":m[0],on:function(){st.mode=last.mode=m[0];draw()}},m[1])}));
    var chips=function(o,key,lab){var ks=Object.keys(o).sort(function(a,b){return (st[key]===b)-(st[key]===a)||o[b]-o[a]});return ks.length?el("div",{class:"chips",role:"group","aria-label":lab},ks.map(function(k){return el("button",{type:"button",class:"tag","data-key":key,"data-v":k,on:function(){st[key]=st[key]===k?null:k;draw()}},k,el("small",{},o[k]+"社"))})):null};
    var q=el("input",{type:"search",placeholder:"社名か証券コード","aria-label":"会社を検索",autocomplete:"off",enterkeyhint:"search"}),body=el("div");
    q.addEventListener("input",function(){st.q=norm(q.value);draw()}); q.addEventListener("keydown",function(e){if(e.key==="Enter")q.blur()});
    add(sc,[el("div",{class:"find"},q,LIST.length>1&&el("button",{type:"button",class:"tag",on:function(){var c;do c=LIST[Math.floor(Math.random()*LIST.length)];while(c===cur);visit(c)}},"おまかせ")),modes,chips(inds,"ind","業種でしぼる"),chips(ths,"theme","特徴でしぼる"),body]);
    function draw(){
      modes.querySelectorAll("button").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.m===st.mode))});
      sc.querySelectorAll("[data-key]").forEach(function(b){b.setAttribute("aria-pressed",String(st[b.dataset.key]===b.dataset.v))});
      var L=LIST.filter(function(c){return (!st.ind||indKey(c)===st.ind)&&(!st.theme||has(c,st.theme))&&(!lk||lk.members.some(function(m){return BYC[m.code]===c}))&&(!st.q||norm([c.code,c.name].concat(c.aliases||[]).join(" ")).indexOf(st.q)>=0)}),out=[el("p",{class:"note",css:"margin:2px 0 0"},(lk?"「"+lk.title+"」　":"")+(st.theme?"特徴「"+st.theme+"」　":"")+L.length+"社")];
      if(!L.length)out.push(el("p",{class:"note"},"当てはまる会社がありません。選んだ札をもう一度押すと外れます。"));
      else if(st.mode==="photo")out.push(el("div",{class:"gal"},L.map(function(c){var o=c.overview||{};return el("button",{type:"button",css:"--sector:"+sector(c),"data-c":c.code,on:function(){visit(c)}},el("span",{class:"c num"},c.code),el("span",{class:"n"},c.name),pic((c.images||{})[(o.product_refs||[])[0]]),c===cur&&el("span",{class:"now"},"いま見ている会社"))})));
      else{
        var cols=[];facts(L[0]).forEach(function(g,gi){g.cells.forEach(function(x,xi){cols.push({n:x[0],gi:gi,xi:xi,k:g.k})})});
        var val=function(c,q){return facts(c)[q.gi].cells[q.xi][1]};
        if(st.sort!=null)L=L.slice().sort(function(a,b){var x=val(a,cols[st.sort]).v,y=val(b,cols[st.sort]).v;if(!isN(x))return isN(y)?1:0;if(!isN(y))return -1;return st.desc?y-x:x-y});
        out.push(el("p",{class:"note",css:"margin:0"},st.sort==null?"証券コード順。項目名を押すと並べ替えます。":cols[st.sort].n+"が"+(st.desc?"大きい":"小さい")+"順。「会社」を押すとコード順に戻ります。"),
        el("div",{class:"tw cmp",css:"margin-top:6px"},el("table",{},el("thead",{},el("tr",{},el("th",{scope:"col"},el("button",{type:"button",css:"text-align:left",on:function(){st.sort=null;draw()}},"会社")),cols.map(function(q,i){var g=WMAP[q.n];return el("th",{scope:"col","aria-sort":st.sort===i?(st.desc?"descending":"ascending"):null},el("button",{type:"button",on:function(){st.desc=st.sort===i?!st.desc:true;st.sort=i;draw()}},q.n+(st.sort===i?(st.desc?"▼":"▲"):""),el("span",{class:"en"},g&&g.en||""),el("span",{class:"en"},q.k)))}))),
          el("tbody",{},L.map(function(c){return el("tr",{},el("td",{css:"--sector:"+sector(c)},el("button",{type:"button",on:function(){visit(c)}},c.code,el("br"),c.name)),cols.map(function(q){var d=val(c,q);return el("td",{},fmt(d.v),d.v!=null&&d.u?el("small",{}," "+d.u):null)}))})))),
        el("p",{class:"note"},"銀行の経常収益・経常利益は各社の概要に表示し、比較表の売上高・営業利益は空欄にしています。会社によって決算期が違うことがあります。期間は各社のページで確認できます。"));
      }
      var bad=check(); if(bad.length)out.push(el("div",{class:"chk"},el("b",{},"データの点検で見つかった問題 "+bad.length+"件"),el("ul",{},bad.slice(0,50).map(function(x){return el("li",{},x)}))));
      var x=$(".cmp",body),sx=x?x.scrollLeft:0; body.replaceChildren.apply(body,out); x=$(".cmp",body); if(x)x.scrollLeft=sx;
    }
    draw(); s.after=function(){var e=sc.querySelector('[data-c="'+(cur&&cur.code)+'"]');if(e&&e.offsetTop>sc.clientHeight-160)sc.scrollTop=e.offsetTop-90};
    return "企業図鑑　一覧";
  });
}

/* ───────── 開始（前回の続きから） ───────── */
try{history.scrollRestoration="manual";history.replaceState({z:0,r:(history.state||{}).r||0},"")}catch(e){hist=false}
var sv=null;try{sv=JSON.parse(localStorage.getItem("zukan-place"));spots=(JSON.parse(localStorage.getItem("zukan-spots"))||[]).filter(function(m){return m&&BYC[m.c]})}catch(e){}
start(sv&&BYC[sv.c]||LIST[0]); if(sv&&BYC[sv.c])restore(sv); landY=scrollY; drawNav();
})();
