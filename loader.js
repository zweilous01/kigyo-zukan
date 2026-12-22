/* ───────── アプリの土台：取り込んだデータをこの端末の中（IndexedDB）に保存して読む ───────── */
(function(){
"use strict";
var NAME="kigyo-zukan",VER=1;
function db(){return new Promise(function(ok,ng){var r=indexedDB.open(NAME,VER);r.onupgradeneeded=function(){var d=r.result;if(!d.objectStoreNames.contains("kv"))d.createObjectStore("kv");if(!d.objectStoreNames.contains("img"))d.createObjectStore("img")};r.onsuccess=function(){ok(r.result)};r.onerror=function(){ng(r.error)}})}
function tx(store,mode,fn){return db().then(function(d){return new Promise(function(ok,ng){var t=d.transaction(store,mode),s=t.objectStore(store),res=fn(s);t.oncomplete=function(){ok(res instanceof IDBRequest?res.result:res)};t.onerror=function(){ng(t.error)};t.onabort=function(){ng(t.error||new Error("保存できませんでした（容量不足の可能性）"))}})})}
var get=function(st,k){return tx(st,"readonly",function(s){return s.get(k)})};

/* 写真：必要になったときだけ端末の中から出す */
var urls={};
window.zukanImage=function(name,ok,ng){
  if(urls[name])return ok(urls[name]);
  get("img",name).then(function(b){if(!b)return ng();urls[name]=URL.createObjectURL(b);ok(urls[name])},ng);
};

/* 部品：取り込み。ChatGPTのHTML（v1〜v3の形）か、JSONをそのまま受け付ける */
function toBlob(d){var m=/^data:([^;,]+)?(;base64)?,(.*)$/s.exec(d);if(!m)return null;var raw=m[2]?atob(m[3]):decodeURIComponent(m[3]),a=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);return new Blob([a],{type:m[1]||"image/webp"})}
function readFile(f){return new Promise(function(ok,ng){var r=new FileReader();r.onload=function(){ok(r.result)};r.onerror=function(){ng(r.error)};r.readAsText(f,"utf-8")})}
function parse(text){
  var t=text.replace(/^\uFEFF/,"").trim(),cat={companies:[],links:[]},embeds={};
  if(t[0]==="{"){cat=JSON.parse(t)}
  else{
    var doc=new DOMParser().parseFromString(t,"text/html"),c=doc.getElementById("catalog-data");
    if(c&&c.textContent.trim()&&c.textContent.trim()!=="/*CATALOG*/")cat=JSON.parse(c.textContent);
    cat.companies=cat.companies||[];cat.links=cat.links||[];
    doc.querySelectorAll("script.company-data").forEach(function(s){var d=JSON.parse(s.textContent);cat.companies=cat.companies.concat(d.companies||[d]);cat.links=cat.links.concat(d.links||[])});
    doc.querySelectorAll('script[id^="img-"]').forEach(function(s){embeds[s.id.slice(4)]=s.textContent.trim()});
  }
  if(!Array.isArray(cat.companies)||!cat.companies.length)throw new Error("このファイルに会社のデータが見つかりません。ChatGPTが作った企業図鑑のHTMLかJSONを選んでください。");
  return {cat:cat,embeds:embeds};
}
function merge(old,add){ // 同じ証券コードは新しい方で置き換え、それ以外は残す
  var o=old||{companies:[],links:[]},out={};
  for(var k in o)out[k]=o[k]; for(k in add)if(["companies","links","glossary"].indexOf(k)<0)out[k]=add[k];
  var by=function(L,key){var m={};(L||[]).forEach(function(x){m[x[key]]=x});return m};
  var C=by(o.companies,"code"),n=0,u=0;(add.companies||[]).forEach(function(x){if(C[x.code])u++;else n++;C[x.code]=x});
  var L=by(o.links,"id");(add.links||[]).forEach(function(x){L[x.id]=x});
  var G=by(o.glossary,"term");(add.glossary||[]).forEach(function(x){G[x.term]=x});
  out.companies=Object.keys(C).map(function(k){return C[k]});out.links=Object.keys(L).map(function(k){return L[k]});out.glossary=Object.keys(G).map(function(k){return G[k]});
  return {cat:out,added:n,updated:u};
}
window.zukanImport=function(file){
  var note=function(t){var e=document.getElementById("imp-msg");if(e)e.textContent=t};
  note("読み込み中…");
  return readFile(file).then(function(text){
    var p=parse(text),imgs={},codes={};
    p.cat.companies.forEach(function(c){codes[c.code]=1;var I=c.images||{};Object.keys(I).forEach(function(k){var im=I[k],safe=String(c.code)+"-"+String(k).replace(/[^\w.-]/g,"_");
      ["image_url","thumb_url"].forEach(function(f,fi){var u=im[f];if(typeof u!=="string")return;var nm=safe+(fi?"-thumb":"");
        if(u.indexOf("embed:")===0&&p.embeds[u.slice(6)])u=p.embeds[u.slice(6)];
        if(u.indexOf("data:image/")===0){var b=toBlob(u);if(b){imgs[nm]=b;im[f]="embed:"+nm}}});
      if(Array.isArray(im.fallback_urls))im.fallback_urls=im.fallback_urls.filter(function(u){return typeof u==="string"&&u.indexOf("data:")!==0});
    })});
    return get("kv","catalog").then(function(old){
      var m=merge(old,p.cat);
      return tx("img","readwrite",function(s){var r=s.openCursor();r.onsuccess=function(){var c=r.result;if(!c)return;var code=String(c.key).split("-")[0];if(codes[code]&&!imgs[c.key])c.delete();c.continue()};Object.keys(imgs).forEach(function(k){s.put(imgs[k],k)})})
        .then(function(){return tx("kv","readwrite",function(s){s.put(m.cat,"catalog");s.put(Date.now(),"updated")})})
        .then(function(){return {companies:p.cat.companies.length,added:m.added,updated:m.updated,images:Object.keys(imgs).length,total:m.cat.companies.length}});
    });
  }).then(function(r){note(r.companies+"社を取り込みました（新しく"+r.added+"社・更新"+r.updated+"社・写真"+r.images+"枚）。図鑑は全部で"+r.total+"社です。開き直します…");setTimeout(function(){location.reload()},1400);return r},
  function(e){note("取り込めませんでした："+(e&&e.message||e));throw e});
};
window.zukanClear=function(){return Promise.all([tx("kv","readwrite",function(s){s.clear()}),tx("img","readwrite",function(s){s.clear()})]).then(function(){try{localStorage.removeItem("zukan-place");localStorage.removeItem("zukan-spots")}catch(e){}location.reload()})};
window.zukanInfo=function(){return Promise.all([get("kv","updated"),navigator.storage&&navigator.storage.estimate?navigator.storage.estimate():null]).then(function(a){return {updated:a[0],usage:a[1]&&a[1].usage}})};

/* 部品：データ欄（一覧のいちばん下と、最初の画面で使う） */
window.zukanDataPanel=function(first){
  var d=document.createElement("section");d.className="datap";
  d.innerHTML=(first?"":'<h3>データ</h3>')+'<p class="dp-tx"></p><label class="dp-btn">データを取り込む<input type="file" accept=".html,.htm,.json,text/html,application/json" hidden></label><p id="imp-msg" class="dp-msg" role="status"></p>'+(first?"":'<button type="button" class="dp-del">取り込んだデータを全部消す</button>');
  d.querySelector(".dp-tx").textContent=first?"ChatGPTが作った企業図鑑のHTMLファイル（例：企業図鑑_15社_v3.html）を選んでください。データはこのスマホの中にだけ保存され、ネットには出ません。":"同じ証券コードの会社は、新しいファイルの内容に置き換わります。ほかの会社は残ります。";
  d.querySelector("input").addEventListener("change",function(){if(this.files[0])window.zukanImport(this.files[0]).catch(function(){});this.value=""});
  var del=d.querySelector(".dp-del"),armed=0;
  if(del)del.addEventListener("click",function(){if(!armed){armed=1;del.textContent="本当に消す（元に戻せません）";del.classList.add("on");setTimeout(function(){armed=0;del.textContent="取り込んだデータを全部消す";del.classList.remove("on")},4000)}else window.zukanClear()});
  if(!first)window.zukanInfo().then(function(i){var p=d.querySelector(".dp-tx");if(i.updated)p.textContent="最後に取り込んだ日時："+new Date(i.updated).toLocaleString("ja-JP")+(i.usage?"／使用量 約"+Math.round(i.usage/1e6)+"MB":"")+"。"+p.textContent});
  return d;
};

/* 開始 */
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
get("kv","catalog").then(function(cat){
  if(cat&&cat.companies&&cat.companies.length){document.getElementById("catalog-data").textContent=JSON.stringify(cat);window.startZukan()}
  else{var w=document.getElementById("welcome");w.hidden=false;w.querySelector(".wl-slot").append(window.zukanDataPanel(true));document.getElementById("nav").hidden=true}
},function(e){document.getElementById("welcome").hidden=false;document.querySelector("#welcome .wl-slot").textContent="この端末ではデータを保存できません："+(e&&e.message||e)});
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js").catch(function(){});
})();
