// Default market opening and closing times (IST). Admin settings will be able to override these values.
const markets=[
  {name:"SRIDEVI",openTime:"11:25",closeTime:"12:25",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"PADMAVATI",openTime:"11:40",closeTime:"12:40",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"TIME BAZAR",openTime:"12:50",closeTime:"13:50",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"SOLAPUR DAY",openTime:"13:20",closeTime:"14:20",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"MILAN DAY",openTime:"14:55",closeTime:"16:55",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"RAJDHANI DAY",openTime:"15:00",closeTime:"17:00",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"KALYAN",openTime:"16:00",closeTime:"18:00",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"SRIDEVI NIGHT",openTime:"19:00",closeTime:"20:00",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"PADMAVTI NIGHT",openTime:"19:50",closeTime:"20:50",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"SOLAPUR NIGHT",openTime:"20:20",closeTime:"21:20",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"MILAN NIGHT",openTime:"20:55",closeTime:"22:55",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"KALYAN NIGHT",openTime:"21:25",closeTime:"23:25",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"RAJDHANI NIGHT",openTime:"21:25",closeTime:"23:40",result:"—",todaySlideDate:null,todaySlide:null},
  {name:"MAIN BAZAR",openTime:"21:50",closeTime:"00:10",result:"—",todaySlideDate:null,todaySlide:null}
];
const RED_JODI_VALUES=new Set(["11","16","22","27","33","38","44","49","50","55","61","66","72","77","83","88","94","99","00","05"]);
// Restore the last published market list immediately, before the network request completes.
try{
  const cachedMarkets=JSON.parse(localStorage.getItem("lr-markets-cache")||"null");
  if(Array.isArray(cachedMarkets)&&cachedMarkets.length)markets.splice(0,markets.length,...cachedMarkets);
}catch(error){console.warn("LIVE RESULT market cache:",error.message);}
const IST_ZONE="Asia/Kolkata";
function istParts(){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:IST_ZONE,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  return Object.fromEntries(parts.filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
}
// Daily slide numbers use one shared IST business day: the previous date remains
// active until 09:00, then the current date becomes active for every visitor.
function dailySlideDateKey(now=istParts()){
  const date=new Date(Date.UTC(Number(now.year),Number(now.month)-1,Number(now.day)));
  if(Number(now.hour)<9)date.setUTCDate(date.getUTCDate()-1);
  return date.getUTCFullYear()+"-"+String(date.getUTCMonth()+1).padStart(2,"0")+"-"+String(date.getUTCDate()).padStart(2,"0");
}
function seededDailyRandom(seedText){
  let seed=2166136261;
  for(let i=0;i<seedText.length;i++){seed^=seedText.charCodeAt(i);seed=Math.imul(seed,16777619);}
  return ()=>{seed+=0x6D2B79F5;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
function renderTodayLuckyBanner(){
  const dateKey=dailySlideDateKey();
  const goldenRandom=seededDailyRandom(dateKey+"|LIVE-RESULT|GOLDEN-ANK");
  const digits=[0,1,2,3,4,5,6,7,8,9];
  for(let i=digits.length-1;i>0;i--){const j=Math.floor(goldenRandom()*(i+1));[digits[i],digits[j]]=[digits[j],digits[i]];}
  $("goldenAnkNumbers").textContent=digits.slice(0,4).join("-");
  const activeMarkets=markets.filter(m=>m.active!==false);
  const rows=activeMarkets.map(m=>{
    const random=seededDailyRandom(dateKey+"|"+(m.id||m.name)+"|LIVE-RESULT|FINAL-ANK");
    return '<div class="final-ank-row"><span>'+cleanPublicText(m.name,50)+'</span><strong>'+Math.floor(random()*10)+'</strong></div>';
  }).join("");
  const ticker=$("finalAnkTicker");
  ticker.innerHTML=rows?rows+rows:'<div class="final-ank-row"><span>Markets loading…</span><strong>—</strong></div>';
  ticker.classList.toggle("ticker-static",activeMarkets.length<2);
  ticker.style.setProperty("--ticker-duration",Math.max(9,activeMarkets.length*1.5)+"s");
}
function clockMinutes(value){const [h,m]=value.split(":").map(Number);return h*60+m;}
function marketIsVisible(m,now){
  if(m.active===false)return false;
  const open=clockMinutes(m.openTime),close=clockMinutes(m.closeTime);
  const nowMinutes=Number(now.hour)*60+Number(now.minute);
  const windowStart=(open-10+1440)%1440;
  const duration=(close-open+1440)%1440;
  const elapsed=(nowMinutes-windowStart+1440)%1440;
  if(String(m.name||"").trim().toUpperCase()==="MAIN BAZAR")return elapsed<=(120-windowStart+1440)%1440;
  return elapsed<=duration+40;
}
function renderScheduledContent(){
  const now=istParts();
  const visible=markets.filter(m=>marketIsVisible(m,now));
  renderTodayLuckyBanner();
  $("liveRows").innerHTML=visible.length?visible.map(m=>`<div class="live-row"><strong class="live-market">${cleanPublicText(m.name,50)}</strong><span class="live-status">${m.result&&m.result!=="—"?renderMainResult(m.result):"Result Loading..."}</span><span class="live-pill"><i></i>LIVE</span></div>`).join(""):'<p class="empty-copy">Market updates will appear here at their scheduled times.</p>';
  const slides=markets.filter(m=>m.todaySlide&&typeof m.todaySlide==="object");
  $("marketSlides").hidden=!slides.length;
  $("slidesTrack").innerHTML=slides.map(m=>`<article class="market-slide"><h3 class="slide-market-name">${cleanPublicText(m.name,50)}</h3></article>`).join("");
}
const translations={
 en:{live:"LIVE UPDATE",results:"ALL MARKET RESULTS",fun:"FUN ZONE",funDesc:"Spin the wheels for entertainment only. These games are not connected to market results.",single:"SINGLE DIGIT ROULETTE",double:"DOUBLE DIGIT ROULETTE",tap:"TAP TO SPIN",chart:"CHART",jodi:"JODI",panel:"PANEL",cartoon:"CARTOON",blogs:"BLOGS / COMMUNITY",contact:"CONTACT"},
 hi:{live:"लाइव अपडेट",results:"सभी बाजार के परिणाम",fun:"मनोरंजन क्षेत्र",funDesc:"केवल मनोरंजन के लिए पहिया घुमाएं। ये खेल बाजार के परिणामों से जुड़े नहीं हैं।",single:"एक अंक रूलेट",double:"दो अंक रूलेट",tap:"TAP TO SPIN",chart:"चार्ट",jodi:"जोड़ी",panel:"पैनल",cartoon:"कार्टून",blogs:"ब्लॉग / समुदाय",contact:"संपर्क"},
 mr:{live:"लाईव्ह अपडेट",results:"सर्व बाजार निकाल",fun:"मनोरंजन विभाग",funDesc:"फक्त मनोरंजनासाठी चाक फिरवा. हे खेळ बाजार निकालांशी जोडलेले नाहीत.",single:"एक अंकी रूलेट",double:"दोन अंकी रूलेट",tap:"TAP TO SPIN",chart:"चार्ट",jodi:"जोडी",panel:"पॅनल",cartoon:"कार्टून",blogs:"ब्लॉग / समुदाय",contact:"संपर्क"}
};
const $=id=>document.getElementById(id);
let toastTimer;
function toast(message){const node=$("toast");node.textContent=message;node.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove("show"),2300);}
function formatMarketClock(value){
  if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value||""))return "";
  const [hour,minute]=value.split(":").map(Number);
  return (hour%12||12)+":"+String(minute).padStart(2,"0")+" "+(hour>=12?"PM":"AM");
}
function marketChartSlug(name){
  return String(name||"market").normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"market";
}
function renderMarkets(){
  const visibleMarkets=markets.map((m,i)=>({m,i})).filter(x=>x.m.active!==false);
  const labels=translations[$("language").value]||translations.en;
  $("markets").innerHTML=visibleMarkets.map(({m,i})=>{
    const days=[5,6,7].includes(Number(m.daysPerWeek))?Number(m.daysPerWeek):7;
    const open=formatMarketClock(m.openTime),close=formatMarketClock(m.closeTime);
    const timeLabel=open&&close?open+" - "+close:"";
    const highlight=["gold","red","blue","green","purple"].includes(m.heroHighlightColor)?m.heroHighlightColor:"";
    return '<article class="market'+(highlight?' market-highlight-'+highlight:'')+'"><div class="market-name-row"><h3>'+cleanPublicText(m.name,50)+'</h3><span class="market-days live-stars" role="img" aria-label="Live rating">★★★★★</span></div>'+
      '<div class="result-number">'+renderMainResult(m.result)+'</div>'+
      (timeLabel?'<p class="market-time">'+timeLabel+'</p>':"")+
      '<div class="market-actions"><button class="market-action-button chart-action-jodi" type="button" data-chart="'+i+'" data-chart-mode="jodi">'+labels.jodi+'</button><button class="market-action-button chart-action-panel" type="button" data-chart="'+i+'" data-chart-mode="panel">'+labels.panel+'</button></div><a class="market-chart-link" href="/charts/'+encodeURIComponent(marketChartSlug(m.name))+'/">VIEW FULL CHART</a></article>';
  }).join("");
  $("pickerMarkets").innerHTML=visibleMarkets.map(({m,i})=>'<button type="button" data-pick-chart="'+i+'">'+cleanPublicText(m.name,50)+'</button>').join("");
  renderScheduledContent();
}
function setLanguage(lang){
  const t=translations[lang]||translations.en;
  $("liveHeading").textContent=t.live;$("resultsHeading").textContent=t.results;$("funHeading").textContent=t.fun;
  $("funDescription").textContent=t.funDesc;$("singleHeading").textContent=t.single;$("doubleHeading").textContent=t.double;
  $("singleHint").textContent=t.tap;$("doubleHint").textContent=t.tap;
  $("cartoonHeading").textContent=t.cartoon;
  document.querySelectorAll(".chart-action-jodi").forEach(b=>b.textContent=t.jodi);document.querySelectorAll(".chart-action-panel").forEach(b=>b.textContent=t.panel);
}
function drawWheel(canvas,count){
  const ctx=canvas.getContext("2d"),size=canvas.width,c=size/2,r=size*.475;
  ctx.clearRect(0,0,size,size);
  const colors=["#e84b4b","#f2a52b","#2875d6","#7b4bc4","#159b91","#e65a9a"];
  for(let i=0;i<count;i++){
    const start=-Math.PI/2+i*2*Math.PI/count,end=start+2*Math.PI/count;
    ctx.beginPath();ctx.moveTo(c,c);ctx.arc(c,c,r,start,end);ctx.closePath();
    ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=count>20?1.5:4;ctx.stroke();
    const mid=(start+end)/2,tx=c+Math.cos(mid)*r*.79,ty=c+Math.sin(mid)*r*.79;
    ctx.save();ctx.translate(tx,ty);ctx.rotate(mid+Math.PI/2);ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font=count>20?"bold 15px Arial":"bold 29px Arial";ctx.fillText(count===10?String(i):String(i).padStart(2,"0"),0,0);ctx.restore();
  }
  ctx.beginPath();ctx.arc(c,c,size*.095,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#d6d9e1";ctx.lineWidth=5;ctx.stroke();
  ctx.fillStyle="#252b3b";ctx.font="bold 25px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("SPIN",c,c);
}
function setupWheel(canvasId,popupId,winnerId,count){
  const canvas=$(canvasId),popup=$(popupId),winner=$(winnerId);drawWheel(canvas,count);
  let spinning=false,rotation=0;
  const spin=()=>{
    if(spinning)return;
    popup.hidden=true;spinning=true;
    const value=Math.floor(Math.random()*count),targetIndex=count===10?value:value;
    const slice=360/count,centerAngle=targetIndex*slice+slice/2;
    const current=((rotation%360)+360)%360;
    const desired=(360-centerAngle+360)%360;
    const extra=360*(5+Math.floor(Math.random()*3));
    const delta=extra+(desired-current+360)%360;
    rotation+=delta;
    canvas.style.transition="transform 4.6s cubic-bezier(.12,.72,.12,1)";
    canvas.style.transform=`rotate(${rotation}deg)`;
    setTimeout(()=>{spinning=false;winner.textContent=count===100?String(value).padStart(2,"0"):String(value);popup.hidden=false;},4700);
  };
  canvas.addEventListener("click",spin);
  canvas.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();spin();}});
}
renderMarkets();
setInterval(()=>renderScheduledContent(),15000);
$("language").addEventListener("change",e=>setLanguage(e.target.value));
$("themeToggle").addEventListener("click",()=>{
  const dark=document.body.classList.toggle("dark");$("themeIcon").textContent=dark?"🌙":"☀️";
  $("themeToggle").setAttribute("aria-label",dark?"Switch to bright theme":"Switch to dark theme");
  localStorage.setItem("lr-theme",dark?"dark":"light");
});
if(localStorage.getItem("lr-theme")==="dark"){document.body.classList.add("dark");$("themeIcon").textContent="🌙";$("themeToggle").setAttribute("aria-label","Switch to bright theme");}
$("menuToggle").addEventListener("click",()=>{
  const open=$("menuToggle").getAttribute("aria-expanded")==="true";
  $("menuToggle").classList.toggle("open",!open);$("menuToggle").setAttribute("aria-expanded",String(!open));
  $("menuToggle").setAttribute("aria-label",open?"Open navigation":"Close navigation");$("radialMenu").hidden=open;
});
function closeMenu(){$("menuToggle").classList.remove("open");$("menuToggle").setAttribute("aria-expanded","false");$("menuToggle").setAttribute("aria-label","Open navigation");$("radialMenu").hidden=true;}
function chartParts(value){
  const parts=String(value||"").trim().split("-").map(x=>x.trim());
  const open=/^\d{3}$/.test(parts[0]||"")?parts[0]:"";
  const jodi=/^\d{1,2}$/.test(parts[1]||"")?parts[1]:"";
  const close=/^\d{3}$/.test(parts[2]||"")?parts[2]:"";
  return {open,jodi,close};
}
function isHolidayValue(value){return /^(?:HOLIDAY|\*{3,}|#{3,}|BAND)$/i.test(String(value||"").trim());}
function isRedJodi(value){return RED_JODI_VALUES.has(String(value||"").trim());}
function renderMainResult(value){const clean=cleanPublicText(value,40);if(isHolidayValue(clean))return '<span class="holiday-star" aria-label="Holiday">★</span>';const p=chartParts(clean);if(p.open&&p.jodi&&p.close&&isRedJodi(p.jodi))return p.open+'-<span class="result-red">'+p.jodi+'</span>-'+p.close;return clean;}
let activeChartMarketIndex=0;
let chartViewMode="panel";
function chartDateObject(iso){return new Date(String(iso)+"T12:00:00");}
function dateKey(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");}
function mondayOf(date){const d=new Date(date);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;}
function formatChartDate(date){return String(date.getDate()).padStart(2,"0")+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+date.getFullYear();}
function renderChartDay(record){
 if(!record)return '<td><div class="chart-day chart-empty-day" aria-hidden="true"></div></td>';
 if(isHolidayValue(record.value))return '<td><div class="chart-day chart-holiday-day"><div class="holiday-star chart-holiday-star" aria-label="Holiday">★</div></div></td>';
 const p=chartParts(record.value);
 if(!p.open&&!p.jodi&&!p.close)return '<td><div class="chart-day"><span class="chart-raw">'+cleanPublicText(record.value,35)+'</span></div></td>';
 if(chartViewMode==="jodi")return '<td><div class="chart-day"><div class="chart-jodi-only '+(isRedJodi(p.jodi)?"result-red":"")+'">'+(p.jodi||"—")+'</div></div></td>';
 return '<td><div class="chart-day"><div class="chart-digits"><span>'+(p.open[0]||"")+'</span><b></b><span>'+(p.close[0]||"")+'</span><span>'+(p.open[1]||"")+'</span><b class="'+(isRedJodi(p.jodi)?"result-red":"")+'">'+(p.jodi||"")+'</b><span>'+(p.close[1]||"")+'</span><span>'+(p.open[2]||"")+'</span><b></b><span>'+(p.close[2]||"")+'</span></div></div></td>';
}
function renderChartHistory(records,market){
 if(!records.length)return '<p class="empty-copy">No chart history has been published for this market yet.</p>';
 // Respect the selected market's existing Admin setting for every historical week.
 const dayCount=[5,6,7].includes(Number(market?.daysPerWeek))?Number(market.daysPerWeek):7;
 const days=dayCount===7?["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]:dayCount===6?["Mon","Tue","Wed","Thu","Fri","Sat"]:["Mon","Tue","Wed","Thu","Fri"];
 const grouped=new Map();
 records.slice().sort((a,b)=>a.date.localeCompare(b.date)).forEach(record=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(record.date||""))return;
  const date=chartDateObject(record.date),weekday=date.getDay();
  const mondayDay=weekday===0?6:weekday-1;
  if(mondayDay>=dayCount)return; // Hide every non-working day for this market.
  const monday=mondayOf(date),key=dateKey(monday),day=mondayDay;
  if(!grouped.has(key))grouped.set(key,Array(dayCount).fill(null));
  if(day<dayCount)grouped.get(key)[day]=record;
 });
 if(!grouped.size)return '<p class="empty-copy">No chart history has been published for this market yet.</p>';
 return '<div class="chart-week-scroll"><table class="result-chart '+(dayCount===7?'chart-seven-day':dayCount===6?'chart-six-day':'chart-five-day')+'"><thead><tr><th class="chart-date-heading">Date</th>'+days.map(d=>'<th>'+d+'</th>').join("")+'</tr></thead><tbody>'+
 Array.from(grouped.entries()).map(([weekStart,cells])=>{
  const first=chartDateObject(weekStart),last=new Date(first);last.setDate(first.getDate()+dayCount-1);
  const dateCell='<td class="chart-range-cell"><strong>'+formatChartDate(first)+'</strong><span>To</span><strong>'+formatChartDate(last)+'</strong></td>';
  return '<tr>'+dateCell+cells.map(renderChartDay).join("")+'</tr>';
 }).join("")+'</tbody></table></div>';
}
function renderSelectedMarketChart(){
 const market=markets[activeChartMarketIndex];if(!market)return;
 $("chartTitle").textContent=cleanPublicText(market.name,50)+" CHART";
 $("chartLatestLabel").textContent=cleanPublicText(market.name,50);
 $("chartLatestResult").innerHTML=renderMainResult(market.result||"—");
 $("chartFooterLatestLabel").textContent=cleanPublicText(market.name,50);
 $("chartFooterLatestResult").innerHTML=renderMainResult(market.result||"—");
 $("panelChartToggle").classList.toggle("selected",chartViewMode==="panel");
 $("jodiChartToggle").classList.toggle("selected",chartViewMode==="jodi");
 $("panelChartToggle").setAttribute("aria-pressed",String(chartViewMode==="panel"));
 $("jodiChartToggle").setAttribute("aria-pressed",String(chartViewMode==="jodi"));
 document.querySelectorAll("#chartModeBottom [data-chart-mode]").forEach(button=>{
  const selected=button.dataset.chartMode===chartViewMode;
  button.classList.toggle("selected",selected);
  button.setAttribute("aria-pressed",String(selected));
 });
 $("allChartsContent").innerHTML=renderChartHistory(Array.isArray(market.chartHistory)?market.chartHistory:[],market);
}
function chartRouteUrl(market,mode){
 const url=new URL(window.location.href);
 url.searchParams.set("chart",String(market.id||activeChartMarketIndex));
 url.searchParams.set("mode",mode);
 return url.pathname+url.search+url.hash;
}
function openChart(index,mode="panel",fromUrl=false){
 activeChartMarketIndex=Number(index)||0;
 chartViewMode=mode==="jodi"?"jodi":"panel";
 const market=markets[activeChartMarketIndex];
 if(!market)return;
 renderSelectedMarketChart();
 document.body.classList.add("chart-page-mode");
 if(!fromUrl)history.pushState({chartView:true},"",chartRouteUrl(market,chartViewMode));
 $("chartDialog").showModal();
 closeMenu();
}
function restoreChartRoute(){
 const params=new URLSearchParams(location.search),marketId=params.get("chart");
 if(!marketId)return;
 const matchedIndex=markets.findIndex(m=>String(m.id)===marketId);
 const fallbackIndex=/^\d+$/.test(marketId)?Number(marketId):-1;
 const index=matchedIndex>=0?matchedIndex:fallbackIndex;
 if(index>=0&&index<markets.length)openChart(index,params.get("mode")||"panel",true);
}
function closeChartPage(){
 if(history.state&&history.state.chartView){history.back();return;}
 const url=new URL(location.href);
 url.searchParams.delete("chart");url.searchParams.delete("mode");
 history.replaceState({},"",url.pathname+url.search+url.hash);
 $("chartDialog").close();document.body.classList.remove("chart-page-mode");
}
function leaveChartView(){
 const dialog=$("chartDialog");
 if(dialog.open)dialog.close();
 document.body.classList.remove("chart-page-mode");
}
window.addEventListener("popstate",()=>{
 if(new URLSearchParams(location.search).has("chart"))restoreChartRoute();
 else leaveChartView();
});
window.addEventListener("pageshow",()=>{
 if(!new URLSearchParams(location.search).has("chart"))leaveChartView();
});
$("chartDialog").addEventListener("cancel",event=>{
 event.preventDefault();
 closeChartPage();
});
$("chartDialog").addEventListener("close",()=>{
 document.body.classList.remove("chart-page-mode");
});
$("markets").addEventListener("click",e=>{const b=e.target.closest("[data-chart]");if(b)openChart(b.dataset.chart,b.dataset.chartMode||"panel");});
$("pickerMarkets").addEventListener("click",e=>{const b=e.target.closest("[data-pick-chart]");if(!b)return;$("marketPicker").close();openChart(b.dataset.pickChart);});
$("panelChartToggle").addEventListener("click",()=>{chartViewMode="panel";renderSelectedMarketChart();const m=markets[activeChartMarketIndex];if(m)history.replaceState(history.state||{},"",chartRouteUrl(m,chartViewMode));});
$("jodiChartToggle").addEventListener("click",()=>{chartViewMode="jodi";renderSelectedMarketChart();const m=markets[activeChartMarketIndex];if(m)history.replaceState(history.state||{},"",chartRouteUrl(m,chartViewMode));});
$("chartModeBottom").addEventListener("click",e=>{
 const button=e.target.closest("[data-chart-mode]");if(!button)return;
 chartViewMode=button.dataset.chartMode;
 renderSelectedMarketChart();
 const m=markets[activeChartMarketIndex];if(m)history.replaceState(history.state||{},"",chartRouteUrl(m,chartViewMode));
});
$("closeChart").addEventListener("click",closeChartPage);
$("closePicker").addEventListener("click",()=>$("marketPicker").close());
$("radialMenu").addEventListener("click",e=>{
  const b=e.target.closest("[data-action]");if(!b)return;closeMenu();
  if(b.dataset.action==="charts")$("marketPicker").showModal();
  else toast("This link will be connected by the admin.");
});

setupWheel("singleWheel","singlePopup","singleWinner",10);
setupWheel("doubleWheel","doublePopup","doubleWinner",100);
setLanguage("en");


// Supabase public result feed. Visitors have read-only access through the table's RLS policy.
const LIVE_RESULT_SUPABASE_URL="https://mazmpqbenduljkklkstm.supabase.co";
const LIVE_RESULT_SUPABASE_KEY="sb_publishable_G4erXVdOECXxkCI6JpJvyQ_WSAq7aTX";
function cleanPublicText(value,max=160){return String(value??"").replace(/[<>]/g,"").slice(0,max);}
function applyPublishedTopBanner(banner){
  const source=banner&&typeof banner==="object"?banner:{};
  const bannerText=cleanPublicText(source.description,1200);
  const bannerImage=typeof source.imageData==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/.test(source.imageData)?source.imageData:"";
  const bannerEl=$("topBanner"),bannerContent=$("topBannerContent");
  bannerContent.replaceChildren();
  if(bannerImage){const img=document.createElement("img");img.className="top-banner-photo";img.src=bannerImage;img.alt="Site banner";img.decoding="async";bannerContent.appendChild(img);}else{const placeholder=document.createElement("div");placeholder.className="top-banner-image-placeholder";placeholder.setAttribute("aria-label","Banner image placeholder");placeholder.textContent="IMAGE";bannerContent.appendChild(placeholder);}
  if(bannerText){const p=document.createElement("p");p.className="top-banner-description";p.textContent=bannerText;bannerContent.appendChild(p);}
  bannerEl.hidden=!(bannerText||bannerImage);
  return {description:bannerText,imageData:bannerImage};
}
try{
  const cachedBanner=JSON.parse(localStorage.getItem("lr-top-banner-cache")||"null");
  if(cachedBanner)applyPublishedTopBanner(cachedBanner);
}catch(error){console.warn("LIVE RESULT banner cache:",error.message);}
async function loadPublishedLiveResult(){
  try{
    const response=await fetch(LIVE_RESULT_SUPABASE_URL+"/rest/v1/live_result_data?id=eq.1&select=data",{cache:"no-store",headers:{apikey:LIVE_RESULT_SUPABASE_KEY,Accept:"application/json"}});
    if(!response.ok)throw new Error("Result service unavailable");
    const rows=await response.json();
    if(!rows.length||!rows[0].data)return;
    const published=rows[0].data;
    if(Array.isArray(published.markets)){
      const savedMarkets=published.markets.filter(Boolean).map((saved,i)=>({
        id:cleanPublicText(saved.id||("market-"+i),80),
        name:cleanPublicText(saved.name,50)||("MARKET "+(i+1)),
        openTime:/^([01]\d|2[0-3]):[0-5]\d$/.test(saved.openTime||"")?saved.openTime:"00:00",
        closeTime:/^([01]\d|2[0-3]):[0-5]\d$/.test(saved.closeTime||"")?saved.closeTime:"23:59",
        result:cleanPublicText(saved.result,40)||"—",
        active:saved.active!==false,
        heroHighlightColor:["gold","red","blue","green","purple"].includes(saved.heroHighlightColor)?saved.heroHighlightColor:"",
        daysPerWeek:[5,6,7].includes(Number(saved.daysPerWeek))?Number(saved.daysPerWeek):7,
        chartHistory:Array.isArray(saved.chartHistory)?saved.chartHistory.map(r=>({date:cleanPublicText(r.date,10),value:cleanPublicText(r.value,300),notes:cleanPublicText(r.notes,500)})):[],heroHighlightColor:["gold","red","blue","green","purple"].includes(saved.heroHighlightColor)?saved.heroHighlightColor:""
      }));
      try{localStorage.setItem("lr-markets-cache",JSON.stringify(savedMarkets));}catch(error){console.warn("LIVE RESULT market cache:",error.message);}
      markets.splice(0,markets.length,...savedMarkets);
    }
    const today=istParts(),todayKey=today.year+"-"+today.month+"-"+today.day;
    const normalizeDate=value=>{
      const raw=String(value||"").trim();
      if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;
      const match=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
      return match?match[3]+"-"+match[2].padStart(2,"0")+"-"+match[1].padStart(2,"0"):"";
    };
    // Keep each market's most recently published slide visible until an admin replaces it.
    const latestSlides=new Map();
    (published.slides||[]).filter(s=>s&&normalizeDate(s.date)&&normalizeDate(s.date)<=todayKey).forEach(s=>{
      const market=markets.find(m=>(s.marketId&&m.id===s.marketId)||m.name.toLowerCase()===String(s.marketName||"").toLowerCase());
      if(!market)return;
      const slideDate=normalizeDate(s.date),previous=latestSlides.get(market.id);
      if(!previous||slideDate>=normalizeDate(previous.date))latestSlides.set(market.id,s);
    });
    markets.forEach(m=>{
      const saved=latestSlides.get(m.id);
      m.todaySlideDate=saved?normalizeDate(saved.date):null;
      m.todaySlide=saved?{title:cleanPublicText(saved.title,100),lead:cleanPublicText(saved.lead,180),line1:cleanPublicText(saved.line1,180),line2:cleanPublicText(saved.line2,180),line3:cleanPublicText(saved.line3,180)}:null;
    });
    const bannerCache=applyPublishedTopBanner(published.topBanner||{});
    try{localStorage.setItem("lr-top-banner-cache",JSON.stringify(bannerCache));}catch(error){console.warn("LIVE RESULT banner cache save:",error.message);}
    const cartoon=published.cartoon||{};
    const cartoonImage=typeof cartoon.imageData==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/.test(cartoon.imageData)?cartoon.imageData:"";
    const cartoonBox=$("cartoonPlaceholder");
    cartoonBox.replaceChildren();
    if(cartoonImage){const img=document.createElement("img");img.className="cartoon-uploaded-image";img.src=cartoonImage;img.alt="Admin uploaded cartoon";cartoonBox.appendChild(img);}
    else cartoonBox.textContent="Admin-uploaded cartoon image will appear here.";
    const announcement=published.announcement||{};
    $("announcement").hidden=!(announcement.active&&announcement.message);
    $("announcementTitle").textContent=cleanPublicText(announcement.title,100)||"ANNOUNCEMENT";
    $("announcementMessage").textContent=cleanPublicText(announcement.message,1000);
    const sectionLabels=published.sectionLabels||{};
    const publicLabel=(value,legacy)=>{const label=cleanPublicText(value,100);return label===legacy?"":label;};
    $("blogEyebrow").textContent=publicLabel(sectionLabels.blogEyebrow,"NEWS & UPDATES");$("blogEyebrow").hidden=!$("blogEyebrow").textContent;
    $("blogHeading").textContent=publicLabel(sectionLabels.blogHeading,"BLOGS / COMMUNITY");$("blogHeading").hidden=!$("blogHeading").textContent;$("blogHeading").parentElement.hidden=!($("blogHeading").textContent||$("blogEyebrow").textContent);
    $("contactEyebrow").textContent=publicLabel(sectionLabels.contactEyebrow,"STAY CONNECTED");$("contactEyebrow").hidden=!$("contactEyebrow").textContent;
    $("contactHeading").textContent=publicLabel(sectionLabels.contactHeading,"CONTACT");$("contactHeading").hidden=!$("contactHeading").textContent;$("contactHeading").parentElement.hidden=!($("contactHeading").textContent||$("contactEyebrow").textContent);
    const contactDetails=published.contactDetails||{};
    const phone=String(contactDetails.phone||"").trim();
    const phoneHref=phone.replace(/[^+0-9]/g,"");
    const phoneLink=$("phoneContactLink");phoneLink.hidden=!(phone&&/^[+0-9]{6,18}$/.test(phoneHref));phoneLink.href=phoneLink.hidden?"#":"tel:"+phoneHref;$("phoneLabel").textContent=phone;
    const email=String(contactDetails.email||"").trim();
    const emailLink=$("emailContactLink");emailLink.hidden=!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);emailLink.href=emailLink.hidden?"#":"mailto:"+email;$("emailLabel").textContent=email;
    phoneLink.parentElement.hidden=phoneLink.hidden&&emailLink.hidden;
    const socialLinks=published.socialLinks||{};
    document.querySelectorAll("[data-social]").forEach(link=>{const platform=link.dataset.social;const raw=String(socialLinks[platform]||"").trim();let safeUrl="";try{const parsed=new URL(raw);if(parsed.protocol==="https:"||parsed.protocol==="http:")safeUrl=parsed.href;}catch(e){}link.hidden=!safeUrl;link.href=safeUrl||"#";link.target="_blank";link.rel="noopener noreferrer";});
    const announcement2=published.announcement2||{};
    const announcement2Heading=publicLabel(sectionLabels.announcement2Heading,"ANNOUNCEMENT 2");
    $("announcement2").hidden=!(announcement2.active&&(announcement2Heading||(announcement2.message||"").trim()));
    $("announcement2Title").textContent=announcement2Heading;$("announcement2Title").hidden=!$("announcement2Title").textContent;
    $("announcement2Message").textContent=cleanPublicText(announcement2.message,1500);$("announcement2Message").hidden=!$("announcement2Message").textContent;
    const customBlock=published.customBlock||{};
    $("customContentBlock").hidden=!(customBlock.active&&((customBlock.title||"").trim()||(customBlock.message||"").trim()));
    $("customContentTitle").textContent=cleanPublicText(customBlock.title,100);
    $("customContentMessage").textContent=cleanPublicText(customBlock.message,3000);
    const disclaimer=published.disclaimer||{};
    $("disclaimerSection").hidden=disclaimer.active===false;
    $("disclaimerHeading").textContent=cleanPublicText(disclaimer.title,100)||"DISCLAIMER";
    const disclaimerDefaults=["LIVE RESULT provides market-result information and historical charts for general informational and educational purposes only. We do not operate, promote, or claim affiliation with any betting, gambling, or Matka business. Information may be delayed, incomplete, or inaccurate, and no result or chart is a guarantee of future outcomes.","Visitors are responsible for understanding and following the laws and regulations applicable in their location. Please do not use this website where access to such information is restricted or unlawful. Use the website at your own discretion; LIVE RESULT is not responsible for decisions or losses arising from reliance on information displayed here.","If you do not agree with this disclaimer, please leave the website. All website content is provided for personal informational use; reproduction or redistribution without permission is not allowed."];
    const disclaimerParagraphs=Array.isArray(disclaimer.paragraphs)&&disclaimer.paragraphs.length?disclaimer.paragraphs:disclaimerDefaults;
    [1,2,3].forEach((n)=>{const paragraph=$("disclaimerParagraph"+n);const value=cleanPublicText(disclaimerParagraphs[n-1]??disclaimerDefaults[n-1],2500);paragraph.textContent=value;paragraph.hidden=!value;});
    const blogPosts=Array.isArray(published.blogPosts)?published.blogPosts.filter(p=>p&&p.published!==false):[];
    const blogList=$("blogList");
    blogList.replaceChildren();
    if(!blogPosts.length){const empty=document.createElement("p");empty.className="empty-copy";empty.textContent="No blog posts published yet.";blogList.appendChild(empty);}
    else blogPosts.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||"").localeCompare(String(a.updatedAt||a.createdAt||""))).forEach(post=>{
      const article=document.createElement("article"),heading=document.createElement("h3"),body=document.createElement("p");
      heading.textContent=cleanPublicText(post.title,120)||"BLOG";
      body.textContent=cleanPublicText(post.content,5000);
      article.append(heading,body);blogList.appendChild(article);
    });
    renderMarkets();
    restoreChartRoute();
  }catch(error){console.warn("LIVE RESULT cloud sync:",error.message);}
}
function dailySlideNumbers(dateKey,marketId){
  const source=dateKey+"|"+marketId+"|LIVE-RESULT-DAILY";let seed=2166136261;
  for(let i=0;i<source.length;i++){seed^=source.charCodeAt(i);seed=Math.imul(seed,16777619);}
  const random=()=>{seed+=0x6D2B79F5;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  const shuffled=()=>{const values=[0,1,2,3,4,5,6,7,8,9];for(let i=values.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[values[i],values[j]]=[values[j],values[i]];}return values;};
  const singles=shuffled().slice(0,4);
  const pairs=singles.map(single=>shuffled().slice(0,2).map(last=>String(single)+String(last)));
  return {singles,pairs};
}
renderScheduledContent=function(){
  const now=istParts(),today=dailySlideDateKey(now);
  renderTodayLuckyBanner();
  const visible=markets.filter(m=>marketIsVisible(m,now));
  $("liveRows").innerHTML=visible.length?visible.map(m=>'<div class="live-row"><strong class="live-market">'+cleanPublicText(m.name,50)+'</strong><span class="live-status">'+(m.result&&m.result!=="—"?renderMainResult(m.result):"Result Loading...")+'</span><span class="live-pill"><i></i>LIVE</span></div>').join(""):'<p class="empty-copy">Market updates will appear here at their scheduled times.</p>';
  const slides=markets.filter(m=>m.active!==false);
  $("marketSlides").hidden=!slides.length;
  $("slidesTrack").innerHTML=slides.map(m=>{
    const data=dailySlideNumbers(today,m.id);
    const pairRows=data.singles.map((digit,i)=>'<div class="slide-pair-row"><strong>'+digit+'</strong><span>'+data.pairs[i].join(" &nbsp; ")+'</span></div>').join("");
    return '<article class="market-slide"><h3 class="slide-market-name">'+cleanPublicText(m.name,50)+'</h3><div class="slide-single-digits">'+data.singles.join(" &nbsp; ")+'</div><div class="slide-pairs">'+pairRows+'</div></article>';
  }).join("");
};
// Re-open a shared/refreshed chart URL immediately from the cached market list.
restoreChartRoute();
loadPublishedLiveResult();
setInterval(loadPublishedLiveResult,30000);
const liveRefreshButton=document.getElementById("liveRefreshButton");
if(liveRefreshButton){
  liveRefreshButton.addEventListener("click",async()=>{
    liveRefreshButton.disabled=true;
    liveRefreshButton.classList.add("is-refreshing");
    try{await loadPublishedLiveResult();renderScheduledContent();}
    finally{liveRefreshButton.disabled=false;liveRefreshButton.classList.remove("is-refreshing");}
  });
}
