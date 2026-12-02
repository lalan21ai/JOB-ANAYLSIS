/* JobMap v2 — map-first job search tracker. Data stays in this browser (localStorage). */
const KEY="jobmap_companies_v1"; // same key as v1 → your old data loads automatically
const S={saved:["Saved","#8a7f78"],visited:["Visited","#3f6fe0"],resume:["Resume sent","#8b5cf6"],applied:["Applied","#1f9d6e"],interview:["Interview","#ee8a1d"],offer:["Offer","#0f9c96"],rejected:["Rejected","#d94452"]};
const CATS=["IT services","Software company","Startup","SaaS","BPO / ITES","Other"];
const opts=a=>a.map(x=>Array.isArray(x)?x:[x,x]);
const FIELDS=[
 ["name","Company name *","text",1],["category","Category","select",0,CATS],["status","Status","select",0,Object.entries(S).map(([k,v])=>[k,v[0]])],
 ["address","Address / area","text",1],["website","Website","url"],["contact","Contact person","text"],["email","Email","email"],["phone","Phone","tel"],
 ["role","Job role","text"],["jobType","Job type","select",0,["Full-time","Internship","Part-time","Contract","Freelance"]],
 ["workMode","Work mode","select",0,["On-site","Remote","Hybrid"]],["salary","Salary / stipend","text"],
 ["priority","Priority","select",0,["Medium","High","Low"]],["source","Application source","text"],["jobUrl","Job URL","url",1],
 ["visitedDate","Date visited","date"],["resumeDate","Resume sent","date"],["appliedDate","Date applied","date"],["followupDate","Follow-up date","date"],
 ["notes","Notes","textarea",1]];
const $=id=>document.getElementById(id);
const esc=(s="")=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const fmt=d=>d?new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short"}):"";
const uid=()=>"c_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const col=s=>(S[s]||S.saved)[1];
const badge=s=>`<span class="badge" style="--c:${col(s)}">${(S[s]||S.saved)[0]}</span>`;

let data=[],found=[],pending=null,pinMode=false,center=[10.7905,78.7047],lastDel=null;
try{data=JSON.parse(localStorage.getItem(KEY))||[]}catch{data=[]}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(data))}catch{toast("Storage full — export a backup!")}render()};
let tt;function toast(msg,undo){const t=$("toast");t.innerHTML=esc(msg)+(undo?'<button data-act="undo">UNDO</button>':"");t.classList.add("show");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("show"),undo?6000:2600)}

/* ---------- Map ---------- */
const map=L.map("lmap",{zoomControl:false}).setView(center,13);L.control.zoom({position:"bottomright"}).addTo(map);
const base={"Street":L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}),
 "Satellite":L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Tiles © Esri"}),
 "Terrain":L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Tiles © Esri"})};
base.Street.addTo(map);L.control.layers(base,null,{position:"topright",collapsed:true}).addTo(map);L.control.scale({imperial:false}).addTo(map);
const layer=L.layerGroup().addTo(map);let ring=null,meMark=null;
const hasLL=c=>Number.isFinite(+c.lat)&&Number.isFinite(+c.lng)&&c.lat!==null&&c.lng!==null;
const pinIcon=c=>L.divIcon({className:"pinw",html:`<div class="pin" style="--c:${c}"></div>`,iconSize:[28,34],iconAnchor:[14,32],popupAnchor:[0,-30]});
const sugIcon=L.divIcon({className:"",html:'<div class="sugpin"></div>',iconSize:[16,16],iconAnchor:[8,8],popupAnchor:[0,-10]});
function drawRing(){const r=+$("radius").value;ring&&map.removeLayer(ring);ring=L.circle(center,{radius:r,color:"#f04b22",weight:2,dashArray:"6 6",fillColor:"#f04b22",fillOpacity:.06,interactive:false}).addTo(map)}
function popup(c,sug){return `<div class="pop"><b>${esc(c.name)}</b><br><small>${esc(c.address||c.category||"")}</small><br>${sug?'<span class="badge" style="--c:#f04b22">Suggestion</span>':badge(c.status)}
<div class="acts">${sug?`<button class="mini" data-act="keep" data-id="${c.id}">＋ Track</button>`:`<button class="mini" data-act="edit" data-id="${c.id}">Open</button><button class="mini" data-act="next" data-id="${c.id}">Advance ›</button>`}${c.website?`<a class="mini" target="_blank" rel="noopener" href="${esc(c.website)}">Site</a>`:""}<a class="mini" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}">Route</a></div></div>`}
const markers={};
function drawMarkers(){layer.clearLayers();Object.keys(markers).forEach(k=>delete markers[k]);
 visible().filter(hasLL).forEach(c=>markers[c.id]=L.marker([c.lat,c.lng],{icon:pinIcon(col(c.status))}).bindPopup(popup(c)).addTo(layer));
 found.filter(f=>!tracked(f.name)).forEach(f=>markers[f.id]=L.marker([f.lat,f.lng],{icon:sugIcon}).bindPopup(popup(f,1)).addTo(layer))}
const tracked=n=>data.some(c=>c.name.toLowerCase()===n.toLowerCase());

/* ---------- Lists ---------- */
function visible(){const q=$("q").value.toLowerCase(),cat=$("cat").value;return data.filter(c=>(cat==="all"||c.category===cat)&&(!q||[c.name,c.address,c.category,c.role].join(" ").toLowerCase().includes(q)))}
const dist=c=>hasLL(c)?map.distance(center,[c.lat,c.lng]):Infinity;
const km=m=>m===Infinity?"":(m<1000?Math.round(m)+" m":(m/1000).toFixed(1)+" km");
function renderList(){const v=visible().sort((a,b)=>dist(a)-dist(b)),s=found.filter(f=>!tracked(f.name)&&(!$("q").value||f.name.toLowerCase().includes($("q").value.toLowerCase()))).sort((a,b)=>dist(a)-dist(b));
 $("count").textContent=v.length;
 $("list").innerHTML=(v.length?v.map(c=>`<div class="item" data-act="focus" data-id="${c.id}"><i style="--c:${col(c.status)}"></i><div><b>${esc(c.name)}</b><small>${esc(c.role||c.category)} ${km(dist(c))?"· "+km(dist(c)):""}</small>${badge(c.status)}</div></div>`).join(""):`<div class="empty">No tracked companies yet.<br>Hit <b>Discover</b> or add one manually.</div>`)
 +(s.length?`<div class="lh">DISCOVERED · ${s.length}</div>`+s.map(f=>`<div class="item sug" data-act="focus" data-id="${f.id}"><i style="--c:#f04b22"></i><div><b>${esc(f.name)}</b><small>${km(dist(f))} ${f.address?"· "+esc(f.address):""}</small></div><div class="acts"><button class="mini" data-act="keep" data-id="${f.id}">＋</button></div></div>`).join(""):"")}
function renderBoard(){const q=$("bq").value.toLowerCase();
 $("kanban").innerHTML=Object.entries(S).map(([k,[l,c]])=>{const items=data.filter(x=>x.status===k&&(!q||[x.name,x.role,x.address].join(" ").toLowerCase().includes(q)));
  return `<div class="col" data-status="${k}" style="--c:${c}"><h3>${l.toUpperCase()}<span>${items.length}</span></h3><div class="cards">${items.map(x=>{const late=x.followupDate&&x.followupDate<=today();return `<div class="kc" draggable="true" data-id="${x.id}" data-act="edit" style="--c:${c}"><b>${esc(x.name)}</b><small>${esc(x.role||x.category)}${x.salary?" · "+esc(x.salary):""}</small>${x.followupDate?`<span class="chip ${late?"late":""}">${late?"⚑ ":"⏱ "}${fmt(x.followupDate)}</span>`:""}${x.priority==="High"?'<span class="chip">★ High</span>':""}</div>`}).join("")||'<div class="empty" style="padding:14px">Drop here</div>'}</div></div>`}).join("")}
function renderDash(){const n=k=>data.filter(c=>c.status===k).length,apps=["applied","interview","offer","rejected"].reduce((a,k)=>a+n(k),0);
 const rate=apps?Math.round((n("interview")+n("offer"))/apps*100):0;
 $("stats").innerHTML=[["Tracked",data.length,"companies"],["Applications",apps,"submitted"],["Interviews",n("interview")+n("offer"),rate+"% of applications"],["Offers",n("offer"),n("offer")?"🎉 Congratulations":"Keep going"]].map(([a,b,c])=>`<div class="stat"><small>${a}</small><strong>${b}</strong><span>${c}</span></div>`).join("");
 const due=data.filter(c=>c.followupDate&&c.followupDate<=today()&&!["rejected","offer"].includes(c.status)).sort((a,b)=>a.followupDate.localeCompare(b.followupDate));
 $("follow").innerHTML=due.length?due.map(c=>`<div class="fu"><div><b>${esc(c.name)}</b><small>${esc(c.role||"Follow up")} · ${c.followupDate<today()?"overdue since ":""}${fmt(c.followupDate)}</small></div><button class="mini" data-act="snooze" data-id="${c.id}">+3d</button><button class="mini" data-act="done" data-id="${c.id}">Done ✓</button></div>`).join(""):'<div class="empty">All caught up ✨<br>Set a follow-up date on a company to see reminders here.</div>';
 const mx=Math.max(1,...Object.keys(S).map(n));
 $("funnel").innerHTML=Object.entries(S).map(([k,[l,c]])=>`<div class="frow"><span>${l}</span><div class="track"><div class="fill" style="--c:${c};width:${n(k)/mx*100}%"></div></div><b>${n(k)}</b></div>`).join("");
 const days=new Set(data.flatMap(c=>[c.visitedDate,c.resumeDate,c.appliedDate]).filter(Boolean));let s=0;for(let i=0;i<365;i++){if(days.has(addDays(-i)))s++;else if(i>0)break}
 const wk=[...days].filter(d=>d>=addDays(-6)).length;
 $("streak").innerHTML=`<b>🔥 ${s}-day streak</b>${wk} action${wk===1?"":"s"} this week`}
function render(){renderList();drawMarkers();renderBoard();renderDash()}

/* ---------- Modal ---------- */
$("fields").innerHTML=FIELDS.map(([id,l,t,full,o])=>`<label class="${full?"full":""}">${l}${t==="select"?`<select id="f_${id}">${opts(o).map(([v,x])=>`<option value="${v}">${x}</option>`).join("")}</select>`:t==="textarea"?`<textarea id="f_${id}" rows="3"></textarea>`:`<input id="f_${id}" type="${t}" ${id==="name"?"required":""}>`}</label>`).join("");
$("cat").innerHTML='<option value="all">All categories</option>'+CATS.map(c=>`<option>${c}</option>`).join("");
$("legend").innerHTML=Object.values(S).map(([l,c])=>`<span><i style="background:${c}"></i>${l}</span>`).join("")+'<span><i style="border:2px dashed #d92e13;background:#fff"></i>Suggestion</span>';
function openModal(c,seed){$("form").reset();$("f_id").value=c?.id||"";$("mtitle").textContent=c?"Edit company":"Add a company";$("delBtn").classList.toggle("hidden",!c);
 FIELDS.forEach(([id])=>$("f_"+id).value=c?.[id]??seed?.[id]??(id==="category"?CATS[0]:id==="status"?"saved":id==="jobType"?"Full-time":id==="workMode"?"On-site":id==="priority"?"Medium":""));
 $("modal").classList.add("open");setTimeout(()=>$("f_name").focus(),50)}
const closeModal=()=>{$("modal").classList.remove("open");pending=null};
const STAMP={visited:"visitedDate",resume:"resumeDate",applied:"appliedDate"};
function setStatus(c,s){c.status=s;const k=STAMP[s];if(k&&!c[k])c[k]=today();c.updatedAt=new Date().toISOString()}
$("form").addEventListener("submit",e=>{e.preventDefault();const id=$("f_id").value,d={};FIELDS.forEach(([k])=>d[k]=$("f_"+k).value.trim());
 if(id){const c=data.find(x=>x.id===id);const old=c.status;Object.assign(c,d,{updatedAt:new Date().toISOString()});if(old!==d.status)setStatus(c,d.status);toast("Company updated")}
 else{const c={id:uid(),...d,lat:pending?.lat??null,lng:pending?.lng??null,createdAt:new Date().toISOString()};setStatus(c,d.status);data.unshift(c);toast(pending?"Company added on the map":"Company added — no map pin yet")}
 closeModal();save()});
$("delBtn").onclick=()=>{const id=$("f_id").value,c=data.find(x=>x.id===id);if(!c)return;lastDel=c;data=data.filter(x=>x.id!==id);closeModal();save();toast("Company deleted",1)};

/* ---------- Actions (one delegated handler — no inline onclick) ---------- */
const order=Object.keys(S);
document.addEventListener("click",e=>{
 if(e.target.closest("[data-close]")||e.target.id==="modal")return closeModal();
 const el=e.target.closest("[data-act]");if(!el)return;const act=el.dataset.act,id=el.dataset.id,c=data.find(x=>x.id===id),f=found.find(x=>x.id===id);
 if(act!=="focus")e.stopPropagation?.();
 if(act==="edit"&&c){map.closePopup();openModal(c)}
 else if(act==="focus"){const t=c||f;if(t&&hasLL(t)){map.flyTo([t.lat,t.lng],Math.max(map.getZoom(),16),{duration:.8});setTimeout(()=>markers[id]?.openPopup(),850)}else if(c)openModal(c)}
 else if(act==="keep"&&f){data.unshift({id:uid(),name:f.name,category:"IT services",status:"saved",address:f.address,website:f.website,phone:f.phone,email:f.email,lat:f.lat,lng:f.lng,priority:"Medium",jobType:"Full-time",workMode:"On-site",notes:"Discovered via OpenStreetMap — verify details.",createdAt:new Date().toISOString()});found=found.filter(x=>x.id!==id);map.closePopup();save();toast("Added to your tracker")}
 else if(act==="next"&&c){const i=order.indexOf(c.status);if(i<order.indexOf("offer")){setStatus(c,order[i+1]);save();map.closePopup();toast("Moved to "+S[c.status][0])}}
 else if(act==="snooze"&&c){c.followupDate=addDays(3);save();toast("Snoozed 3 days")}
 else if(act==="done"&&c){c.followupDate="";save();toast("Follow-up cleared")}
 else if(act==="undo"&&lastDel){data.unshift(lastDel);lastDel=null;save();$("toast").classList.remove("show")}
},true);

/* nav */
const titles={map:"Explore companies",board:"Your pipeline",dash:"Dashboard"};
document.querySelectorAll(".nav").forEach(b=>b.onclick=()=>{document.querySelectorAll(".nav,.view").forEach(x=>x.classList.remove("on"));b.classList.add("on");$(b.dataset.view).classList.add("on");$("title").textContent=titles[b.dataset.view];if(b.dataset.view==="map")setTimeout(()=>map.invalidateSize(),60)});
$("addBtn").onclick=()=>openModal();
["q","cat"].forEach(i=>$(i).addEventListener("input",()=>{renderList();drawMarkers()}));$("bq").oninput=renderBoard;

/* drag & drop pipeline */
const kb=$("kanban");let dragId=null;
kb.addEventListener("dragstart",e=>{const k=e.target.closest(".kc");if(!k)return;dragId=k.dataset.id;k.classList.add("drag");e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",dragId)});
kb.addEventListener("dragend",()=>{document.querySelectorAll(".drag,.over").forEach(x=>x.classList.remove("drag","over"))});
kb.addEventListener("dragover",e=>{const c=e.target.closest(".col");if(c){e.preventDefault();document.querySelectorAll(".over").forEach(x=>x.classList.remove("over"));c.classList.add("over")}});
kb.addEventListener("drop",e=>{e.preventDefault();const c=e.target.closest(".col"),it=data.find(x=>x.id===dragId);if(c&&it&&it.status!==c.dataset.status){setStatus(it,c.dataset.status);save();toast(`${it.name} → ${S[it.status][0]}`)}});

/* location tools */
async function geocode(q){const r=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q="+encodeURIComponent(q));if(!r.ok)throw Error("Location search failed");const j=await r.json();if(!j.length)throw Error("Location not found");return[+j[0].lat,+j[0].lon]}
$("locBtn").onclick=async()=>{const q=$("loc").value.trim();if(!q)return toast("Enter a city or area first");try{toast("Searching…");center=await geocode(q);map.flyTo(center,13);drawRing();toast("Moved to "+q)}catch(e){toast(e.message)}};
$("loc").onkeydown=e=>e.key==="Enter"&&$("locBtn").click();
$("radius").onchange=()=>{center=[map.getCenter().lat,map.getCenter().lng];drawRing();renderList()};
map.on("moveend",()=>{if(!$("map").classList.contains("on"))return;center=[map.getCenter().lat,map.getCenter().lng];drawRing();renderList()});
$("meBtn").onclick=()=>{if(!navigator.geolocation)return toast("Location not supported");toast("Finding you…");
 navigator.geolocation.getCurrentPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];meMark&&map.removeLayer(meMark);meMark=L.marker(ll,{icon:L.divIcon({className:"",html:'<div class="me"></div>',iconSize:[18,18]}),zIndexOffset:900}).addTo(map).bindPopup("📍 You are here");map.flyTo(ll,15);toast("Found you")},
 er=>toast(er.code===1?"Please allow location access":"Couldn't get your location"),{enableHighAccuracy:true,timeout:15000})};
function setPin(on){pinMode=on;$("pinBtn").textContent=on?"✕ Cancel pin":"＋ Pin on map";$("hint").textContent=on?"Click the map to drop your company pin":"Tap a pin to see details";map.getContainer().style.cursor=on?"crosshair":""}
$("pinBtn").onclick=()=>setPin(!pinMode);
map.on("click",e=>{if(!pinMode)return;pending={lat:+e.latlng.lat.toFixed(6),lng:+e.latlng.lng.toFixed(6)};setPin(false);openModal();toast("Location set — fill in the details")});

/* discovery — results are SUGGESTIONS; you choose what enters your tracker */
const OVP=["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"];
$("findBtn").onclick=async()=>{const b=$("findBtn"),r=+$("radius").value,{lat,lng}=map.getCenter();center=[lat,lng];drawRing();
 const q=`[out:json][timeout:40];(nwr(around:${r},${lat},${lng})["office"~"it|software|company|telecommunication",i];nwr(around:${r},${lat},${lng})["name"~"software|technolog|infotech|info tech|systems|solutions|digital|labs|IT services",i]["shop"!~"."]["amenity"!~"."];);out center tags;`;
 b.disabled=true;b.textContent="Searching…";let j=null;
 for(const u of OVP){try{const res=await fetch(u,{method:"POST",body:"data="+encodeURIComponent(q)});if(res.ok){j=await res.json();break}}catch{}}
 b.disabled=false;b.textContent="✦ Discover IT companies";
 if(!j)return toast("Discovery service is busy — try again in a minute");
 const seen=new Set(found.map(f=>f.name.toLowerCase()));let add=0;
 j.elements.forEach(el=>{const t=el.tags||{},n=t.name,la=el.lat??el.center?.lat,lo=el.lon??el.center?.lon;if(!n||la==null||seen.has(n.toLowerCase())||tracked(n))return;seen.add(n.toLowerCase());
  found.push({id:"f_"+el.id,name:n,lat:la,lng:lo,address:[t["addr:street"],t["addr:city"]].filter(Boolean).join(", "),website:t.website||t["contact:website"]||"",phone:t.phone||t["contact:phone"]||"",email:t.email||t["contact:email"]||""});add++});
 render();toast(add?`${add} suggestions found — tap ＋ to track`:"No new companies in this area")};

/* export / import */
const dl=(name,txt,type)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)};
$("csvBtn").onclick=()=>{if(!data.length)return toast("Nothing to export yet");const ks=FIELDS.map(f=>f[0]);dl("jobmap-companies.csv","\ufeff"+[ks.join(","),...data.map(c=>ks.map(k=>`"${String(c[k]??"").replace(/"/g,'""')}"`).join(","))].join("\r\n"),"text/csv");toast("CSV exported")};
$("exportJson").onclick=()=>{dl(`jobmap-backup-${today()}.json`,JSON.stringify(data,null,1),"application/json");toast("Backup saved")};
$("importBtn").onclick=()=>$("importFile").click();
$("importFile").onchange=async e=>{try{const j=JSON.parse(await e.target.files[0].text());if(!Array.isArray(j))throw 0;const ids=new Set(data.map(c=>c.id));let n=0;j.forEach(c=>{if(c&&c.name&&!ids.has(c.id)){data.push({...c,id:c.id||uid()});n++}});save();toast(`Restored ${n} companies`)}catch{toast("That file isn't a valid JobMap backup")}e.target.value=""};

/* theme + shortcuts */
const setTheme=t=>{document.documentElement.dataset.theme=t;try{localStorage.setItem("jobmap_theme",t)}catch{}};
setTheme((()=>{try{return localStorage.getItem("jobmap_theme")}catch{}})()||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"));
$("themeBtn").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
document.addEventListener("keydown",e=>{const typing=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
 if(e.key==="Escape"){closeModal();setPin(false)}else if(!typing&&e.key==="/"){e.preventDefault();$("q").focus()}else if(!typing&&e.key==="n"){e.preventDefault();openModal()}});
drawRing();render();
