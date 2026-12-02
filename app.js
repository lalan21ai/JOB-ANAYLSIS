/* JobMap MVP — browser storage only. Data stays in this browser until a backend is added. */
const STORAGE_KEY = "jobmap_companies_v1";
const STATUS = {
  saved:{label:"Saved",color:"#8994a5",bg:"#f0f2f5"},
  visited:{label:"Visited",color:"#4778e8",bg:"#edf2ff"},
  resume:{label:"Resume sent",color:"#8b5cf6",bg:"#f3edff"},
  applied:{label:"Applied",color:"#22a879",bg:"#e8f7f1"},
  interview:{label:"Interview",color:"#ed9b35",bg:"#fff5e7"},
  rejected:{label:"Rejected",color:"#e35e67",bg:"#fff0f1"},
  offer:{label:"Offer",color:"#16a6a0",bg:"#e8f8f7"}
};
let companies = loadCompanies();
let map, markers = [], searchCenter = [10.7905,78.7047];

let radiusCircle = null;
let pinModeActive = false;
// Current user location markers
let userLocationMarker = null;
let userAccuracyCircle = null;

let selectedCoordinates = null;

function loadCompanies(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY))||[]}catch{return []}}
function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(companies));renderAll()}
function uid(){return "c_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,7)}
function escapeHTML(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function statusBadge(status){const s=STATUS[status]||STATUS.saved;return `<span class="status-badge" style="background:${s.bg};color:${s.color}">${s.label}</span>`}
function toast(msg){const el=document.getElementById("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}

function initMap(){
  map = L.map("map").setView(searchCenter, 13);

// 1. STREET MAP
const streetLayer = L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
    }
);

// 2. SATELLITE MAP
const satelliteLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri'
    }
);

// 3. TERRAIN MAP
const terrainLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri'
    }
);

// Default map
// Open Satellite View by default
satelliteLayer.addTo(map);

// MAP LAYER SWITCHER
const baseMaps = {
    "Street Map": streetLayer,
    "Satellite View": satelliteLayer,
    "Terrain View": terrainLayer
};

L.control.layers(
    baseMaps,
    null,
    {
        position: "topright",
        collapsed: false
    }
).addTo(map);

// DISTANCE SCALE
L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false
}).addTo(map);

  renderMap();

  // Manual map pin placement
  map.on("click", function(event) {

    if (!pinModeActive) return;

    selectedCoordinates = {
      lat: Number(event.latlng.lat.toFixed(6)),
      lng: Number(event.latlng.lng.toFixed(6))
    };

    setPinMode(false);

    openModal();

    toast("Location selected! Enter company details.");
  });
}
function markerIcon(status) {

    const color = (STATUS[status] || STATUS.saved).color;

    return L.divIcon({

        className: "jobmap-custom-marker",

        html: `
            <div class="custom-pin" style="--pin-color:${color}">

                <svg
                    width="38"
                    height="46"
                    viewBox="0 0 38 46"
                    xmlns="http://www.w3.org/2000/svg"
                >

                    <path
                        d="M19 2
                           C9.6 2 2 9.6 2 19
                           C2 30 19 44 19 44
                           C19 44 36 30 36 19
                           C36 9.6 28.4 2 19 2Z"
                        fill="${color}"
                        stroke="white"
                        stroke-width="2.5"
                    />

                    <circle
                        cx="19"
                        cy="19"
                        r="7"
                        fill="white"
                    />

                    <circle
                        cx="19"
                        cy="19"
                        r="3"
                        fill="${color}"
                    />

                </svg>

            </div>
        `,

        iconSize: [38, 46],

        iconAnchor: [19, 44],

        popupAnchor: [0, -42]

    });

}
// Draw the selected search radius on the map
function updateRadiusCircle() {

    if (!map) return;

    const radius = Number(
        document.getElementById("radiusFilter").value
    );

    const center = map.getCenter();

    searchCenter = [center.lat, center.lng];

    if (radiusCircle) {
        map.removeLayer(radiusCircle);
    }

    radiusCircle = L.circle(searchCenter, {
        radius: radius,
        color: "#4267e8",
        weight: 2,
        fillColor: "#4267e8",
        fillOpacity: 0.08
    }).addTo(map);
}
function renderMap(){
  if(!map)return;markers.forEach(m=>map.removeLayer(m));markers=[];
  companies.filter(c=>Number.isFinite(Number(c.lat))&&Number.isFinite(Number(c.lng))).forEach(c=>{
    const m=L.marker([Number(c.lat),Number(c.lng)],{icon:markerIcon(c.status)}).addTo(map);
    m.bindPopup(`<b>${escapeHTML(c.name)}</b><br>${escapeHTML(c.address||c.category||"Company")}<br>${statusBadge(c.status)}<br><button onclick="editCompany('${c.id}')" style="margin-top:8px;padding:6px 9px;cursor:pointer">Open details</button>`);
    m.on("click",()=>highlightCompany(c.id));markers.push(m);
  });
}
function visibleCompanies(){
  const q=(document.getElementById("companySearch")?.value||"").toLowerCase();
  const cat=document.getElementById("categoryFilter")?.value||"all";
  return companies.filter(c=>(!q||[c.name,c.address,c.category,c.role].join(" ").toLowerCase().includes(q))&&(cat==="all"||c.category===cat));
}
function renderCompanyList(){
  const list=document.getElementById("companyList"),items=visibleCompanies();
  document.getElementById("nearbyCount").textContent=items.length;
  document.getElementById("resultCount").textContent=`${items.length} tracked ${items.length===1?"company":"companies"}`;
  list.innerHTML=items.length?items.map(c=>`<div class="company-item" onclick="focusCompany('${c.id}')"><i class="company-pin" style="background:${(STATUS[c.status]||STATUS.saved).color}"></i><div><b>${escapeHTML(c.name)}</b><small>${escapeHTML(c.category||"Other")} ${c.address?"· "+escapeHTML(c.address):""}</small>${statusBadge(c.status)}</div></div>`).join(""):`<div class="empty-state">No companies here yet.<br>Discover nearby companies or add one manually.</div>`;
}
function highlightCompany(id){document.querySelectorAll(".company-item").forEach(x=>x.style.outline="");}
function focusCompany(id){const c=companies.find(x=>x.id===id);if(!c)return;if(Number.isFinite(Number(c.lat))&&Number.isFinite(Number(c.lng)))map.setView([c.lat,c.lng],16);editCompany(id)}
function renderStats(target){
  const counts={saved:0,visited:0,resume:0,applied:0,interview:0,offer:0};companies.forEach(c=>{if(counts[c.status]!==undefined)counts[c.status]++});
  const cards=[["Total companies",companies.length,"In your tracker"],["Visited",counts.visited,"Companies you visited"],["Resume sent",counts.resume,"Resumes shared"],["Applications",counts.applied,"Applications submitted"]];
  document.getElementById(target).innerHTML=cards.map(([a,b,c])=>`<div class="stat-card"><small>${a}</small><strong>${b}</strong><span>${c}</span></div>`).join("");
}
function renderTracker(){
  renderStats("trackerStats");
  const q=(document.getElementById("trackerSearch")?.value||"").toLowerCase(),st=document.getElementById("statusFilter")?.value||"all";
  const rows=companies.filter(c=>(st==="all"||c.status===st)&&(!q||[c.name,c.category,c.role,c.address].join(" ").toLowerCase().includes(q)));
  document.getElementById("trackerTable").innerHTML=rows.length?rows.map(c=>`<tr><td><div class="table-company"><i class="company-pin" style="background:${(STATUS[c.status]||STATUS.saved).color}"></i><b>${escapeHTML(c.name)}</b></div></td><td>${escapeHTML(c.category||"—")}</td><td>${statusBadge(c.status)}</td><td>${escapeHTML(c.role||"—")}</td><td>${c.followupDate?formatDate(c.followupDate):"—"}</td><td><button class="table-action" onclick="editCompany('${c.id}')">Edit</button></td></tr>`).join(""):`<tr><td colspan="6"><div class="empty-state">No matching companies. Add your first company to get started.</div></td></tr>`;
}
function formatDate(d){return new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}
function renderDashboard(){
  renderStats("dashboardStats");
  const today=new Date().toISOString().slice(0,10);
  const due=companies.filter(c=>c.followupDate&&c.followupDate<=today&&c.status!=="rejected"&&c.status!=="offer").sort((a,b)=>a.followupDate.localeCompare(b.followupDate));
  document.getElementById("followupList").innerHTML=due.length?due.map(c=>`<div class="followup-item"><div><b>${escapeHTML(c.name)}</b><small>${escapeHTML(c.role||"Follow up")} · ${formatDate(c.followupDate)}</small></div><span class="due">${c.followupDate<today?"Overdue":"Due today"}</span></div>`).join(""):`<div class="empty-state">No follow-ups due. Add a follow-up date to a company to see reminders here.</div>`;
  const order=["saved","visited","resume","applied","interview","offer","rejected"],max=Math.max(1,...order.map(s=>companies.filter(c=>c.status===s).length));
  document.getElementById("pipelineList").innerHTML=order.map(s=>{const n=companies.filter(c=>c.status===s).length;return `<div class="pipeline-row"><label>${STATUS[s].label}</label><div class="bar-bg"><div class="bar-fill" style="width:${n/max*100}%;background:${STATUS[s].color}"></div></div><b>${n}</b></div>`}).join("");
}
function renderAll(){renderCompanyList();renderMap();renderTracker();renderDashboard()}
function openModal(company){
  document.getElementById("companyForm").reset();document.getElementById("companyId").value=company?.id||"";
  document.getElementById("modalTitle").textContent=company?"Edit company":"Add a company";
  document.getElementById("deleteCompanyBtn").classList.toggle("hidden",!company);
  const fields = [
  "name", "category", "status", "address",
  "website", "contact", "email", "phone",
  "role", "jobType", "workMode", "salary",
  "priority", "source", "jobUrl",
  "visitedDate", "resumeDate", "appliedDate",
  "followupDate", "notes"
];
  fields.forEach(k=>{const el=document.getElementById(k);if(el)el.value=company?.[k]|| (k==="category"?"IT services":k==="status"?"saved":"")});
  document.getElementById("companyModal").classList.add("open");
}
function setPinMode(active) {

  pinModeActive = active;

  const button = document.getElementById("pinModeBtn");
  const hint = document.getElementById("mapHint");

  button.textContent = active
    ? "Cancel pin placement"
    : "＋ Pin on map";

  hint.textContent = active
    ? "Click anywhere on the map to place your company pin"
    : "Select a pin to view company details";

  map.getContainer().style.cursor =
    active ? "crosshair" : "";
}
function closeModal(){document.getElementById("companyModal").classList.remove("open")}
function editCompany(id){const c=companies.find(x=>x.id===id);if(c)openModal(c)}
function getFormData(){
  const keys=["name","category","status","address","website","contact","email","phone","role","jobUrl","visitedDate","resumeDate","appliedDate","followupDate","notes"];
  const data={};keys.forEach(k=>data[k]=document.getElementById(k).value.trim());return data;
}
document.getElementById("companyForm").addEventListener("submit",e=>{
  e.preventDefault();const id=document.getElementById("companyId").value,data=getFormData();
  if(!data.name){toast("Company name is required.");return}
  if(id){

  companies = companies.map(c =>
    c.id === id
      ? {
          ...c,
          ...data,
          lat: selectedCoordinates?.lat ?? c.lat,
          lng: selectedCoordinates?.lng ?? c.lng,
          updatedAt: new Date().toISOString()
        }
      : c
  );

  toast("Company updated.");

} else {

  companies.unshift({
    id: uid(),
    ...data,
    lat: selectedCoordinates?.lat ?? null,
    lng: selectedCoordinates?.lng ?? null,
    createdAt: new Date().toISOString()
  });

  toast("Company added with map location.");

}

selectedCoordinates = null;
  closeModal();persist();
});
document.getElementById("deleteCompanyBtn").addEventListener("click",()=>{const id=document.getElementById("companyId").value;if(!id)return;if(confirm("Delete this company from your tracker?")){companies=companies.filter(c=>c.id!==id);closeModal();persist();toast("Company deleted.")}});
["closeModal","cancelModal"].forEach(id=>document.getElementById(id).addEventListener("click",closeModal));
document.getElementById("companyModal").addEventListener("click",e=>{if(e.target.id==="companyModal")closeModal()});
document.getElementById("addCompanyBtn").addEventListener("click",()=>openModal());
document.getElementById("pinModeBtn")
  .addEventListener("click", function() {

    setPinMode(!pinModeActive);

    if (pinModeActive) {
      toast("Click on the map to place a pin.");
    }

  });
document.getElementById("companySearch").addEventListener("input",renderCompanyList);
document.getElementById("categoryFilter").addEventListener("change",renderCompanyList);
document.getElementById("trackerSearch").addEventListener("input",renderTracker);
document.getElementById("statusFilter").addEventListener("change",renderTracker);
document.querySelectorAll(".nav-item").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.remove("active"));btn.classList.add("active");
  document.querySelectorAll(".view").forEach(x=>x.classList.remove("active"));document.getElementById(btn.dataset.view+"View").classList.add("active");
  document.getElementById("pageTitle").textContent=({map:"Explore companies",tracker:"My tracker",dashboard:"Dashboard"})[btn.dataset.view];
  if(btn.dataset.view==="map")setTimeout(()=>map.invalidateSize(),100);
}));
async function geocode(query){
  const url=`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res=await fetch(url,{headers:{"Accept-Language":"en"}});if(!res.ok)throw Error("Location search failed");const data=await res.json();if(!data.length)throw Error("Location not found");return [Number(data[0].lat),Number(data[0].lon)];
}
document.getElementById("searchLocationBtn").addEventListener("click",async()=>{
  const q=document.getElementById("locationSearch").value.trim();if(!q){toast("Enter a city or area first.");return}
  try{toast("Searching location...");searchCenter=await geocode(q);map.setView(searchCenter,13);toast("Map moved to "+q)}catch(e){toast(e.message)}
});
document.getElementById("locationSearch").addEventListener("keydown",e=>{if(e.key==="Enter")document.getElementById("searchLocationBtn").click()});

// CURRENT USER LOCATION
document.getElementById("nearMeBtn").addEventListener("click", () => {

    if (!navigator.geolocation) {
        toast("Your browser does not support location.");
        return;
    }

    toast("Finding your current location...");

    navigator.geolocation.getCurrentPosition(

        (position) => {

            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const accuracy = position.coords.accuracy;

            searchCenter = [lat, lng];

            // Remove previous location marker
            if (userLocationMarker) {
                map.removeLayer(userLocationMarker);
            }

            if (userAccuracyCircle) {
                map.removeLayer(userAccuracyCircle);
            }

            // Beautiful blue location symbol
            const locationIcon = L.divIcon({

                className: "user-location-icon",

                html: `
                    <div class="location-pulse">
                        <div class="location-dot"></div>
                    </div>
                `,

                iconSize: [30, 30],
                iconAnchor: [15, 15]

            });

            // Add current location marker
            userLocationMarker = L.marker(
                [lat, lng],
                {
                    icon: locationIcon,
                    zIndexOffset: 1000
                }
            ).addTo(map);

            userLocationMarker.bindPopup(`
                <div style="text-align:center">
                    <strong>📍 You are here</strong><br>
                    <small>Current location</small>
                </div>
            `);

            // Show GPS accuracy area
            userAccuracyCircle = L.circle(
                [lat, lng],
                {
                    radius: accuracy,
                    color: "#4285F4",
                    weight: 1,
                    fillColor: "#4285F4",
                    fillOpacity: 0.10
                }
            ).addTo(map);

            // Move map to current location
            map.flyTo([lat, lng], 16, {
                animate: true,
                duration: 1.5
            });

            userLocationMarker.openPopup();

            toast("Your current location found!");

        },

        (error) => {

            if (error.code === 1) {
                toast("Please allow location permission.");
            } else if (error.code === 2) {
                toast("Your location is unavailable.");
            } else {
                toast("Location request timed out. Try again.");
            }

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }

    );

});

document.getElementById("discoverBtn").addEventListener("click",discoverNearby);
async function discoverNearby() {

    const radius = Number(
        document.getElementById("radiusFilter").value
    );

    // Always use the current visible map centre
    const center = map.getCenter();

    const lat = center.lat;
    const lon = center.lng;

    searchCenter = [lat, lon];

    updateRadiusCircle();

    const query = `
        [out:json][timeout:40];

        (
            nwr(around:${radius},${lat},${lon})
            ["office"~"it|software|company",i];

            nwr(around:${radius},${lat},${lon})
            ["name"~"software|technology|technologies|infotech|IT services",i];
        );

        out center tags;
    `;

    const btn = document.getElementById("discoverBtn");

    btn.disabled = true;
    btn.textContent = "Searching...";

    try {

        const response = await fetch(
            "https://overpass-api.de/api/interpreter",
            {
                method: "POST",
                body: query
            }
        );

        if (!response.ok) {
            throw new Error(
                "Map discovery service is busy. Please try again."
            );
        }

        const data = await response.json();

        let added = 0;

        data.elements.forEach(element => {

            const tags = element.tags || {};

            const name = tags.name;

            if (!name) return;

            const companyLat =
                element.lat ?? element.center?.lat;

            const companyLng =
                element.lon ?? element.center?.lon;

            if (companyLat == null || companyLng == null) return;

            const alreadyExists = companies.some(company =>
                company.name.toLowerCase() === name.toLowerCase()
            );

            if (alreadyExists) return;

            companies.push({

                id: uid(),

                name: name,

                category: "IT services",

                status: "saved",

                address: [
                    tags["addr:street"],
                    tags["addr:city"]
                ].filter(Boolean).join(", "),

                website: tags.website || tags["contact:website"] || "",

                phone: tags.phone || tags["contact:phone"] || "",

                email: tags.email || tags["contact:email"] || "",

                lat: Number(companyLat),

                lng: Number(companyLng),

                notes: "Discovered from OpenStreetMap. Verify details.",

                createdAt: new Date().toISOString()

            });

            added++;

        });

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(companies)
        );

        renderAll();

        toast(
            added
                ? `Found ${added} new companies within ${radius / 1000} km.`
                : `No new companies found within ${radius / 1000} km.`
        );

    } catch (error) {

        toast(error.message || "Discovery failed.");

    } finally {

        btn.disabled = false;
        btn.textContent = "⌕ Discover nearby";

    }

}
document.getElementById("discoverBtn").addEventListener("click",discoverNearby);
document.getElementById("radiusFilter").addEventListener(
    "change",
    updateRadiusCircle
);
document.getElementById("exportBtn").addEventListener("click",()=>{
  if(!companies.length){toast("Nothing to export yet.");return}
  const cols=["name","category","status","address","website","contact","email","phone","role","jobUrl","visitedDate","resumeDate","appliedDate","followupDate","notes"];
  const csv=[cols.join(","),...companies.map(c=>cols.map(k=>`"${String(c[k]??"").replace(/"/g,'""')}"`).join(","))].join("\r\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="jobmap-companies.csv";a.click();URL.revokeObjectURL(url);toast("CSV exported.");
});
initMap();renderAll();
