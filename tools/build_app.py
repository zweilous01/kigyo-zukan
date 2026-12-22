import json,re,sys
t=open('/home/claude/zukan3/template2.html',encoding='utf-8').read()
def R(a,b,cnt=1):
    global t
    assert t.count(a)==cnt,(t.count(a),a[:80]); t=t.replace(a,b)
R('<script type="application/json" id="catalog-data">\n/*CATALOG*/\n</script>','<script type="application/json" id="catalog-data"></script>')
R('<script>\n(function(){\n"use strict";','<script>\nwindow.startZukan=function(){\n"use strict";')
i=t.rindex('})();\n</script>'); t=t[:i]+'};\n</script>\n<script src="loader.js"></script>'+t[i+len('})();\n</script>'):]
a=t.index('var waits=[];\nfunction embed('); b=t.index('\n',t.index('function tryAll('))
t=t[:a]+'function embed(u,ok,ng){if(u.indexOf("embed:")!==0)return ok(u);window.zukanImage(u.slice(6),ok,ng)} // 写真は端末の中から必要な分だけ'+t[b:]
R('var bad=check(); if(bad.length)out.push(el("div",{class:"chk"}','out.push(window.zukanDataPanel(false)); var bad=check(); if(bad.length)out.push(el("div",{class:"chk"}')
R('<title>企業図鑑</title>','''<title>企業図鑑</title>
<link rel="manifest" href="manifest.json">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<meta name="theme-color" content="#ffc72e">''')
R('<main id="app" tabindex="-1"></main>','''<div id="welcome" hidden><div class="wl"><img src="icon-192.png" alt="" width="96" height="96"><h1>企業図鑑</h1><p>写真を眺めて、気づいたら詳しくなっている図鑑。</p><div class="wl-slot"></div></div></div>
<main id="app" tabindex="-1"></main>''')
# 説明コメントの先頭に、アプリ版の注記
R('<!--\n【ChatGPTへ','<!--\n【アプリ版】この index.html には会社のデータを書き込まない。データはアプリの「データを取り込む」から端末に入れる。\n　下の説明は、ChatGPTが作るデータ用HTMLの書き方（そのファイルを取り込む）。\n\n【ChatGPTへ')
R('</style>','''#welcome[hidden],.nav[hidden]{display:none}
#welcome{min-height:100vh;display:grid;place-items:center;background:var(--sector);padding:24px var(--gut)}
.wl{max-width:440px;width:100%;text-align:center}
.wl h1{font-size:34px;font-weight:800;margin-top:10px}
.wl>p{font-size:15px;margin:4px 0 18px}
.wl .datap{background:#fff;text-align:left;margin:0;border:0;padding:18px}
.datap{margin-top:28px;border-top:2px solid var(--ink);padding-top:12px}
.datap h3{font-size:18px}
.dp-tx,.dp-msg{font-size:14px;line-height:1.7;color:var(--sub);margin:6px 0 10px}
.dp-msg:empty{display:none}
.dp-msg{color:var(--ink);font-weight:700}
.dp-btn{display:block;text-align:center;background:var(--ink);color:#fff;font-weight:700;font-size:16px;padding:13px;cursor:pointer}
.dp-del{display:block;width:100%;margin-top:14px;border:1.5px solid #b3261e;color:#b3261e;font-weight:700;padding:10px;min-height:44px;text-align:center}
.dp-del.on{background:#b3261e;color:#fff}
</style>''')
open('/home/claude/zukan3/app/index.html','w',encoding='utf-8').write(t)
json.dump({"name":"企業図鑑","short_name":"企業図鑑","start_url":"./","scope":"./","display":"standalone","background_color":"#ffc72e","theme_color":"#ffc72e","lang":"ja",
 "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png","purpose":"any maskable"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]},open('/home/claude/zukan3/app/manifest.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
