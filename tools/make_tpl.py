s=open('template.html',encoding='utf-8').read()
def cut(a,b): i=s.index(a); return s[i:s.index(b,i)]
R=lambda t,a,b:(t.count(a)==1 or exit(f'NG {t.count(a)} {a}')) and t.replace(a,b)
css_mid=cut('/* 表とグラフ */','.note{font-size')
css_idx=cut('/* 一覧 */','@media (max-width:345px)')
css=open('css2.css').read()+css_mid.replace('.kinds{display:flex;gap:6px;margin:8px 0 0}\n','')+open('mid.css').read()+css_idx+open('end.css').read()
M='/* ───────── '
js=cut('<script>\n(function(){',M+'面：表・グラフ')
# 指標ごとの色
js=R(js,'/* ───────── 部品：グラフ','''/* 指標の色。どのページのどのグラフでも、同じ指標は同じ色 */
function mcol(n){return /売上|収益/.test(n)?"#2f6db5":/営業利益/.test(n)?"#0f8a6d":/配当|利回り/.test(n)?"#8450a6":/純利益|1株利益/.test(n)?"#d9622b":"#3c5474"}
/* ───────── 部品：グラフ''')
js=R(js,'box.append(head(i),yr(','box.append(head(i),paint(i,yr(')
js=R(js,'"% + 2px)"},fmt(v))]},s.z))});','"% + 2px)"},fmt(v))]},s.z)))});')
js=R(js,'box.append(head(tot));\n      box.append(yr(','box.append(head(tot));\n      box.append(paint(tot,yr(')
js=R(js,'fmt(r[tot])))},s.z));','fmt(r[tot])))},s.z),t.title));')
js=R(js,'var kv=function(cls','var paint=function(i,e,n){e.style.setProperty("--bar",mcol(n||names[i]));return e};\n  var kv=function(cls')
js=R(js,'css:"left:"+Math.min(s.p(v),s.z)+"%;width:max(1px,','css:"background:"+mcol(names[i])+";left:"+Math.min(s.p(v),s.z)+"%;width:max(1px,')
js=R(js,'parts.forEach(function(i,n){kv(n?"s2":"",names[i])});','parts.forEach(function(i,n){kv(n?"s2":"",names[i])});paint(tot,key,t.title);')
# 自社の行と、図鑑にいる会社へのリンク
js=R(js,'function tableEl(t){','''var BYN={};LIST.forEach(function(c){[c.name].concat(c.aliases||[]).forEach(function(n){BYN[n]=c})});
function tableEl(t,c){''')
js=R(js,'class:kj>=0&&/予想/.test(r[kj])?"fc":null}','class:kj>=0&&/予想/.test(r[kj])?"fc":c&&BYN[r[0]]===c?"me":null}')
js=R(js,'if(i===0&&isYear(C[0]))return el("td",{},String(v));','if(i===0&&isYear(C[0]))return el("td",{},String(v)); if(i===0&&BYN[v]&&BYN[v]!==c)return el("td",{},el("button",{type:"button",class:"go",on:function(){visit(BYN[v])}},v));')
js=R(js,'chart(t),tableEl(t),','chart(t),tableEl(t,c),')
# 写真：予備URL・軽量版・切り抜き
a=js.index('  if(url){var i=el("img",{alt:im.name'); b=js.index('  return box;',a)
js=js[:a]+'''  var list=(opt.full?[im.image_url,im.thumb_url]:[im.thumb_url,im.image_url]).concat(im.fallback_urls||[]).map(function(u){return safeUrl(u,true)}).filter(Boolean);
  if(im.fit==="cover"&&!opt.full)box.classList.add("cover");
  if(list.length)load(list,function(u,ng){var i=el("img",{alt:im.name||"",decoding:"async",loading:opt.eager?null:"lazy",referrerpolicy:"no-referrer"});i.onload=function(){box.classList.add("ok")};i.onerror=function(){i.remove();ng()};embed(u,function(v){i.src=v},i.onerror);box.append(i)},opt.fail);
  else if(opt.fail)setTimeout(opt.fail,0);
'''+js[b:]
js=R(js,'opt=opt||{}; im=im||{}; var url=safeUrl(im.image_url,true),box','opt=opt||{}; im=im||{}; var box')
js=R(js,'/* ───────── 部品：写真 ───────── */','''/* ───────── 部品：写真 ───────── */
/* embed:名前 … ファイル末尾の写真置き場から取り出す。まだ読み込み中なら届くまで待つ */
var waits=[];
function embed(u,ok,ng){
  if(u.indexOf("embed:")!==0)return ok(u);
  var t=function(){var e=document.getElementById("img-"+u.slice(6)); if(e&&(e.nextSibling||document.readyState!=="loading")){var d=safeUrl(e.textContent.trim(),true);d?ok(d):ng();return true} if(document.readyState!=="loading"){ng();return true}};
  if(!t()){waits.push(t);if(waits.length===1)tryAll()}
}
function tryAll(){waits=waits.filter(function(t){return !t()});if(waits.length)setTimeout(tryAll,120)}
function load(list,put,end){var n=0;(function go(){if(n<list.length)put(list[n++],go);else if(end)end()})()} // だめなら次のURLを試す''')
a=js.index('  if(url){var i=el("img",{alt:"",referrer'); b=js.index('  return d;',a)
js=js[:a]+'''  load([im.image_url].concat(im.fallback_urls||[]).map(function(u){return safeUrl(u,true)}).filter(Boolean),function(u,ng){var i=el("img",{alt:"",referrerpolicy:"no-referrer"});i.style.opacity=0;i.style.pointerEvents="none";i.onload=function(){i.style.opacity=1;i.alt=im.name+"のロゴ"};i.onerror=function(){i.remove();ng()};embed(u,function(v){i.src=v},i.onerror);d.append(i)});
'''+js[b:]
js=R(js,'var url=safeUrl(im.image_url,true),page=safeUrl(im.page_url),d=','var page=safeUrl(im.page_url),d=')
# 面：下の画面は動かさない
js=R(js,'if(s.after)s.after();\n  try','if(s.after)s.after(); hidePill();\n  try')
# 点検
js=R(js,'src(b.source_ids,"本文");})});','''src(b.source_ids,"本文");
      if(b.type==="diagram"&&!(b.data||(c.diagrams||{})[b.ref]))w("本文の図 "+b.ref+" が diagrams にない"); (b.refs||[]).forEach(function(r){if(!I[r])w("本文の画像 "+r+" がない")});
      if(b.type==="related"&&!(DB.links||[]).some(function(l){return l.id===b.ref}))w("related「"+b.ref+"」が links にない");
      if(b.section&&!SNAME[b.section])w("section「"+b.section+"」は使えない名前");
      (b.strong||[]).forEach(function(x){if(String(b.text||"").indexOf(x)<0)w("strong の「"+x+"」が本文と一致しない")});
      if(["heading","paragraph","note","table","image","gallery","diagram","related"].indexOf(b.type)<0)w("type「"+b.type+"」は使えない名前");})});
    for(var g in c.diagrams||{}){if(!DG[c.diagrams[g].type])w("図 "+g+" の type が使えない名前");src(c.diagrams[g].source_ids,"図 "+g)}
    ((c.overview||{}).highlights||[]).forEach(function(x){if(x.see&&!spotOf(c,x.see))w("highlights の see「"+x.see+"」が見つからない");src(x.source_ids,"highlights")});
    (c.profile||[]).concat((c.traits||{}).strengths||[],(c.traits||{}).weaknesses||[]).forEach(function(x){src(x.source_ids,"概要の欄")});''')
js=R(js,'return out;\n}\n\n/* ───────── 部品：用語','return out;\n}\n/* ───────── 部品：用語'.replace('\n/*','\n\n/*'))
js=R(js,'function check(){\n  var out=[].concat(BROKEN)','var checked=null;\nfunction check(){\n  if(checked)return checked; var out=checked=[].concat(BROKEN)')
guide=open('guide.txt',encoding='utf-8').read()
html=f'''<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light">
<title>企業図鑑</title>
<!--
{guide}-->
<style>
{css}</style>
</head>
<body>
<main id="app" tabindex="-1"></main>
<nav class="nav" id="nav" aria-label="会社の移動"></nav>
<noscript><p class="fatal">この図鑑はJavaScriptを使って表示します。ファイルをChromeなどのブラウザで開いてください。</p></noscript>

<script type="application/json" id="catalog-data">
/*CATALOG*/
</script>

{js}{open('page.js',encoding='utf-8').read()}</script>
<!--IMAGES-->
</body>
</html>
'''
open('template2.html','w',encoding='utf-8').write(html)
