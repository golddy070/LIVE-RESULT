const SUPABASE_URL="https://mazmpqbenduljkklkstm.supabase.co";
const SUPABASE_KEY="sb_publishable_G4erXVdOECXxkCI6JpJvyQ_WSAq7aTX";
const ADMIN_EMAIL="golddy070@gmail.com";
const EMERGENCY_MARKET_IDS=new Set(["market-mx287jy0","market-3","market-9"]);
const emergencyChartDirtyDates=new Set();
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const defaults=[["SRIDEVI","11:25","12:25"],["PADMAVATI","11:40","12:40"],["TIME BAZAR","12:50","13:50"],["SOLAPUR DAY","13:20","14:20"],["MILAN DAY","14:55","16:55"],["RAJDHANI DAY","15:00","17:00"],["KALYAN","16:00","18:00"],["SRIDEVI NIGHT","19:00","20:00"],["PADMAVTI NIGHT","19:50","20:50"],["SOLAPUR NIGHT","20:20","21:20"],["MILAN NIGHT","20:55","22:55"],["KALYAN NIGHT","21:25","23:25"],["RAJDHANI NIGHT","21:25","23:40"],["MAIN BAZAR","21:50","00:10"]];
let state={markets:defaults.map(([name,openTime,closeTime],i)=>({id:"market-"+i,name,openTime,closeTime,result:"—",active:true,chartHistory:[]})),announcement:{active:false,title:"ANNOUNCEMENT",message:""},announcement2:{active:false,title:"ANNOUNCEMENT 2",message:""},sectionLabels:{blogEyebrow:"NEWS & UPDATES",blogHeading:"BLOGS / COMMUNITY",contactEyebrow:"STAY CONNECTED",contactHeading:"CONTACT",announcement2Heading:"ANNOUNCEMENT 2"},customBlock:{active:false,title:"",message:""},disclaimer:{active:true,title:"DISCLAIMER",paragraphs:["LIVE RESULT provides market-result information and historical charts for general informational and educational purposes only. We do not operate, promote, or claim affiliation with any betting, gambling, or Matka business. Information may be delayed, incomplete, or inaccurate, and no result or chart is a guarantee of future outcomes.","Visitors are responsible for understanding and following the laws and regulations applicable in their location. Please do not use this website where access to such information is restricted or unlawful. Use the website at your own discretion; LIVE RESULT is not responsible for decisions or losses arising from reliance on information displayed here.","If you do not agree with this disclaimer, please leave the website. All website content is provided for personal informational use; reproduction or redistribution without permission is not allowed."]},blogPosts:[],topBanner:{description:"",imageData:""},cartoon:{imageData:""},slides:[]};
let selectedMarketId=null;
let selectedMarketSavedResult="";
let marketResultDirty=false;
const $=id=>document.getElementById(id);
function setHTML(id,value){const el=$(id);if(!el)throw new Error("Admin page is out of date: missing #"+id+". Refresh the page.");el.innerHTML=value;}
function indiaDate(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function indiaTime(){return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());}
function marketResultDate(){
 const today=indiaDate();
 if(indiaTime()>="02:00")return today;
 const [year,month,day]=today.split("-").map(Number);
 return new Date(Date.UTC(year,month-1,day-1)).toISOString().slice(0,10);
}
function status(s){$("saveStatus").textContent=s;}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function normalize(){state.markets=(state.markets||[]).map((m,i)=>({...m,id:m.id||"market-"+i,active:m.active!==false,daysPerWeek:[5,6,7].includes(Number(m.daysPerWeek))?Number(m.daysPerWeek):7,chartHistory:Array.isArray(m.chartHistory)?m.chartHistory:[]}));state.slides=Array.isArray(state.slides)?state.slides:[];state.announcement=state.announcement||{active:false,title:"ANNOUNCEMENT",message:""};state.announcement2=state.announcement2||{active:false,title:"ANNOUNCEMENT 2",message:""};state.sectionLabels={blogEyebrow:"",blogHeading:"",contactEyebrow:"",contactHeading:"",announcement2Heading:"",...(state.sectionLabels||{})};state.socialLinks={whatsapp:"",instagram:"",telegram:"",youtube:"",...(state.socialLinks||{})};state.contactDetails={phone:"",email:"",...(state.contactDetails||{})};for(const [key,old] of Object.entries({blogEyebrow:"NEWS & UPDATES",blogHeading:"BLOGS / COMMUNITY",contactEyebrow:"STAY CONNECTED",contactHeading:"CONTACT",announcement2Heading:"ANNOUNCEMENT 2"})){if(state.sectionLabels[key]===old)state.sectionLabels[key]="";}state.customBlock={active:false,title:"",message:"",...(state.customBlock||{})};state.disclaimer={active:true,title:"DISCLAIMER",paragraphs:["LIVE RESULT provides market-result information and historical charts for general informational and educational purposes only. We do not operate, promote, or claim affiliation with any betting, gambling, or Matka business. Information may be delayed, incomplete, or inaccurate, and no result or chart is a guarantee of future outcomes.","Visitors are responsible for understanding and following the laws and regulations applicable in their location. Please do not use this website where access to such information is restricted or unlawful. Use the website at your own discretion; LIVE RESULT is not responsible for decisions or losses arising from reliance on information displayed here.","If you do not agree with this disclaimer, please leave the website. All website content is provided for personal informational use; reproduction or redistribution without permission is not allowed."],...(state.disclaimer||{})};state.disclaimer.paragraphs=Array.isArray(state.disclaimer.paragraphs)?state.disclaimer.paragraphs:["LIVE RESULT provides market-result information and historical charts for general informational and educational purposes only. We do not operate, promote, or claim affiliation with any betting, gambling, or Matka business. Information may be delayed, incomplete, or inaccurate, and no result or chart is a guarantee of future outcomes.","Visitors are responsible for understanding and following the laws and regulations applicable in their location. Please do not use this website where access to such information is restricted or unlawful. Use the website at your own discretion; LIVE RESULT is not responsible for decisions or losses arising from reliance on information displayed here.","If you do not agree with this disclaimer, please leave the website. All website content is provided for personal informational use; reproduction or redistribution without permission is not allowed."];state.blogPosts=Array.isArray(state.blogPosts)?state.blogPosts:[];state.topBanner=state.topBanner||{description:"",imageData:""};state.cartoon=state.cartoon||{imageData:""};}
function renderPicks(){if($("emergencyMarket")){const emergencyMarkets=state.markets.filter(m=>EMERGENCY_MARKET_IDS.has(m.id));const selected=$("emergencyMarket").value;setHTML("emergencyMarket",emergencyMarkets.map(m=>'<option value="'+safe(m.id)+'">'+safe(m.name)+(m.active?' · ACTIVE':' · PAUSED')+'</option>').join(""));$("emergencyMarket").value=emergencyMarkets.some(m=>m.id===selected)?selected:(emergencyMarkets.some(m=>m.id===selectedMarketId)?selectedMarketId:(emergencyMarkets[0]?.id||""));}if($("quickResultMarket")){const selected=$("quickResultMarket").value;setHTML("quickResultMarket",state.markets.map(m=>'<option value="'+safe(m.id)+'">'+safe(m.name)+(m.active?' · ACTIVE':' · PAUSED')+'</option>').join(""));$("quickResultMarket").value=state.markets.some(m=>m.id===selected)?selected:(selectedMarketId||state.markets[0]?.id||"");updateQuickResultCurrent();}setHTML("marketSelect",state.markets.map((m,i)=>'<option value="'+safe(m.id)+'">#'+(i+1)+' · '+safe(m.name)+(m.active?' · ACTIVE':' · PAUSED')+'</option>').join(""));$("marketSelect").value=selectedMarketId||state.markets[0]?.id||"";setHTML("slideMarket",state.markets.map(m=>'<option value="'+safe(m.id)+'">'+safe(m.name)+'</option>').join(""));}
function weekStartForISO(iso){const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function currentFilteredHistory(){
 const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return [];
 const week=$("chartWeek").value;
 return m.chartHistory.filter(r=>!week||weekStartForISO(r.date)===week).slice().sort((x,y)=>x.date.localeCompare(y.date));
}
function renderHistory(){
 const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;
 const valid=m.chartHistory.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date||""));
 const yearEl=$("chartYear"),monthEl=$("chartMonth"),weekEl=$("chartWeek"),today=indiaDate();
 const years=[...new Set(valid.map(r=>r.date.slice(0,4)))].sort().reverse();
 const year=years.includes(yearEl.value)?yearEl.value:today.slice(0,4);
 yearEl.innerHTML=[...new Set([...years,year])].sort().reverse().map(y=>`<option value="${y}">${y}</option>`).join("");yearEl.value=year;
 const monthOptions=Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0"));
 const existingMonths=valid.filter(r=>r.date.slice(0,4)===year).map(r=>r.date.slice(5,7)).sort();
 const month=monthOptions.includes(monthEl.value)?monthEl.value:(year===today.slice(0,4)?today.slice(5,7):(existingMonths.at(-1)||"12"));
 monthEl.innerHTML=monthOptions.map(v=>`<option value="${v}">${new Date(Number(year),Number(v)-1,1).toLocaleString("en-IN",{month:"long"})}</option>`).join("");monthEl.value=month;
 const count=new Date(Number(year),Number(month),0).getDate(),weekSet=new Set();
 for(let n=1;n<=count;n++){const iso=year+"-"+month+"-"+String(n).padStart(2,"0");weekSet.add(weekStartForISO(iso));}
 const weeks=[...weekSet].sort().reverse(),week=weeks.includes(weekEl.value)?weekEl.value:(weeks.find(w=>w<=today)||weeks[0]||"");
 weekEl.innerHTML=weeks.map(w=>{const d=new Date(w+"T12:00:00"),last=new Date(d);last.setDate(d.getDate()+(m.daysPerWeek-1));return `<option value="${w}">${d.toLocaleDateString("en-GB")} To ${last.toLocaleDateString("en-GB")}</option>`;}).join("");weekEl.value=week;
 const days=[5,6,7].includes(Number(m.daysPerWeek))?Number(m.daysPerWeek):7,base=new Date((week||today)+"T12:00:00"),records=new Map(m.chartHistory.map(r=>[r.date,r]));
 const rows=Array.from({length:days},(_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);const iso=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),r=records.get(iso)||{};return `<div class="week-chart-row"><strong>${d.toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short"})}</strong><input class="week-chart-input" data-week-date="${iso}" data-week-key="value" value="${safe(r.value||"")}" placeholder="Result / HOLIDAY"><input class="week-chart-input week-notes" data-week-date="${iso}" data-week-key="notes" value="${safe(r.notes||"")}" placeholder="Notes (optional)"></div>`;}).join("");
 setHTML("chartHistoryList",`<div class="week-chart-editor"><div class="week-chart-head"><strong>DAY / DATE</strong><strong>CHART RESULT</strong><strong>NOTES</strong></div>${rows}</div><p class="admin-note">Edit all ${days} days, then press the single Save &amp; Publish Changes button. Empty days stay empty.</p>`);
}
function captureWeekEditor(){
 const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;const drafts=new Map();
 document.querySelectorAll(".week-chart-input").forEach(el=>{const row=drafts.get(el.dataset.weekDate)||{date:el.dataset.weekDate,value:"",notes:""};row[el.dataset.weekKey]=el.value.trim();drafts.set(el.dataset.weekDate,row);});
 for(const [date,row] of drafts){
  const i=m.chartHistory.findIndex(r=>r.date===date);
  const previousValue=i>=0?String(m.chartHistory[i].value||"").trim():"";
  if(String(row.value||"").trim()!==previousValue&&String(row.value||"").trim())emergencyChartDirtyDates.add(date);
  if(!row.value&&!row.notes){if(i>=0)m.chartHistory.splice(i,1);}
  else if(i>=0)m.chartHistory[i]={...m.chartHistory[i],...row};
  else m.chartHistory.push(row);
 }
}
let editingBlogId=null;
function renderBlogPosts(){
 const posts=state.blogPosts||[];
 const html=posts.length?posts.map(post=>'<div class="chart-entry"><div><strong>'+safe(post.title||"Untitled blog")+'</strong><br><small>'+(post.published?'Published':'Draft')+'</small></div><button type="button" class="admin-btn secondary" data-edit-blog="'+safe(post.id)+'">Edit</button><button type="button" class="admin-btn danger" data-delete-blog="'+safe(post.id)+'">Delete</button></div>').join(""):'<p class="empty-note">No blog posts saved yet.</p>';
 setHTML("blogPostsList",html);
}
function resetBlogForm(){editingBlogId=null;$("blogForm").reset();$("blogPublished").checked=true;$("saveBlog").textContent="Save Blog Post";}
function renderSlides(){const html=state.slides.length?state.slides.slice().sort((a,b)=>b.date.localeCompare(a.date)).map((s,i)=>'<div class="chart-entry"><div><strong>'+safe(s.marketName||state.markets.find(m=>m.id===s.marketId)?.name||"MARKET")+'</strong><br><small>'+safe(s.date)+'</small></div><button type="button" class="admin-btn secondary" data-edit-slide="'+i+'">Edit</button><button type="button" class="admin-btn danger" data-delete-slide="'+i+'">Delete</button></div>').join(""):'<p class="empty-note">No slides saved yet.</p>';setHTML("savedSlidesList",html);}
function selectMarket(id){selectedMarketId=id;const m=state.markets.find(x=>x.id===id);$("marketDetail").hidden=!m;$("noMarketSelected").hidden=!!m;if(!m)return;selectedMarketSavedResult=String(m.result||"");marketResultDirty=false;$("selectedMarketTitle").textContent=m.name+" — Details";$("marketName").value=m.name;$("marketResult").value=m.result||"";$("resultDate").value=marketResultDate(m);$("marketOpen").value=m.openTime||"";$("marketClose").value=m.closeTime||"";$("marketDaysPerWeek").value=String([5,6,7].includes(Number(m.daysPerWeek))?m.daysPerWeek:7);$("marketHighlightColor").value=m.heroHighlightColor||"";$("marketPosition").value=String(state.markets.indexOf(m)+1);$("marketActive").checked=m.active!==false;$("chartMarketSummary").textContent=m.name+" — chart history";renderHistory();renderPicks();}
function updateQuickResultCurrent(){const el=$("quickResultCurrent");if(!el)return;const m=state.markets.find(x=>x.id===$("quickResultMarket").value);el.textContent=m?"Current result for "+m.name+": "+(m.result||"—"):"Select a market to see its current result.";}
function render(){renderPicks();$("announcementActive").checked=!!state.announcement.active;$("announcementTitle").value=state.announcement.title||"";$("announcementMessage").value=state.announcement.message||"";$("announcement2Message").value=state.announcement2.message||"";$("blogHeadingLabel").value=state.sectionLabels.blogHeading||"";$("blogEyebrowLabel").value=state.sectionLabels.blogEyebrow||"";$("contactHeadingLabel").value=state.sectionLabels.contactHeading||"";$("contactEyebrowLabel").value=state.sectionLabels.contactEyebrow||"";$("contactPhone").value=state.contactDetails.phone||"";$("contactEmail").value=state.contactDetails.email||"";$("socialWhatsapp").value=state.socialLinks.whatsapp||"";$("socialInstagram").value=state.socialLinks.instagram||"";$("socialTelegram").value=state.socialLinks.telegram||"";$("socialYoutube").value=state.socialLinks.youtube||"";$("announcement2HeadingLabel").value=state.sectionLabels.announcement2Heading||"";$("customBlockActive").checked=!!state.customBlock.active;$("customBlockTitle").value=state.customBlock.title||"";$("customBlockMessage").value=state.customBlock.message||"";$("disclaimerActive").checked=state.disclaimer.active!==false;$("disclaimerTitle").value=state.disclaimer.title||"DISCLAIMER";$("disclaimerParagraph1").value=state.disclaimer.paragraphs[0]||"";$("disclaimerParagraph2").value=state.disclaimer.paragraphs[1]||"";$("disclaimerParagraph3").value=state.disclaimer.paragraphs[2]||"";renderBlogPosts();renderSlides();$("topBannerDescription").value=state.topBanner.description||"";$("topBannerPhotoStatus").textContent=state.topBanner.imageData?"A photo is saved and will be shown on the homepage.":"No photo saved yet.";if($("cartoonPhotoStatus"))$("cartoonPhotoStatus").textContent=state.cartoon.imageData?"A cartoon image is saved and ready to publish.":"No cartoon image saved yet.";if($("cartoonPreview")){$("cartoonPreview").replaceChildren();if(state.cartoon.imageData){const img=document.createElement("img");img.src=state.cartoon.imageData;img.alt="Cartoon preview";$("cartoonPreview").appendChild(img);}}if(selectedMarketId&&state.markets.some(m=>m.id===selectedMarketId))selectMarket(selectedMarketId);else if(state.markets.length)selectMarket(state.markets[0].id);}
async function loadState(){const {data,error}=await sb.from("live_result_data").select("data").eq("id",1).maybeSingle();if(error)throw error;if(data?.data)state={...state,...data.data};normalize();render();}
function syncResultChart(m){
 if(!m)return;
 const value=String(m.result||"").trim();
 if(!(/^\d{3}(?:-\d{1,2})?(?:-\d{3})?$/.test(value)||/^(?:HOLIDAY|\*{3,}|#{3,}|BAND)$/i.test(value)))return;
 const date=$("resultDate").value||marketResultDate(m);
 const record={date,value,notes:"Automatically updated from the market result"};
 const existing=m.chartHistory.findIndex(x=>x.date===date);
 if(existing>=0)m.chartHistory[existing]={...m.chartHistory[existing],...record};else m.chartHistory.push(record);
}
function captureMarket(){const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;m.name=$("marketName").value.trim()||m.name;m.result=$("marketResult").value.trim()||"—";m.resultDate=$("resultDate").value||marketResultDate(m);m.openTime=$("marketOpen").value||m.openTime;m.closeTime=$("marketClose").value||m.closeTime;m.daysPerWeek=[5,6,7].includes(Number($("marketDaysPerWeek").value))?Number($("marketDaysPerWeek").value):7;m.active=$("marketActive").checked;m.heroHighlightColor=$("marketHighlightColor").value||"";m.displayPosition=state.markets.indexOf(m)+1;syncResultChart(m);}
async function preserveLatestMarketResults(){
 const {data,error}=await sb.from("live_result_data").select("data").eq("id",1).single();
 if(error)throw error;
 const latestMarkets=Array.isArray(data?.data?.markets)?data.data.markets:[];
 for(const market of state.markets){
  const latest=latestMarkets.find(item=>item.id===market.id);
  if(!latest)continue;
  market.result=latest.result??market.result;
  market.resultDate=latest.resultDate??market.resultDate;
  if(latest.resultDate&&Array.isArray(latest.chartHistory)){
   const latestRecord=latest.chartHistory.find(row=>row.date===latest.resultDate);
   if(latestRecord){
    market.chartHistory=Array.isArray(market.chartHistory)?market.chartHistory:[];
    const index=market.chartHistory.findIndex(row=>row.date===latestRecord.date);
    if(index>=0)market.chartHistory[index]={...market.chartHistory[index],...latestRecord};
    else market.chartHistory.push(latestRecord);
   }
  }
 }
}
async function publishManualChartEdits(){
 const market=state.markets.find(x=>x.id===selectedMarketId);
 if(!market)return;
 const today=marketResultDate();
 const record=market.chartHistory.find(row=>row.date===today);
 if(!emergencyChartDirtyDates.has(today)||!record||!String(record.value||"").trim()||marketResultDirty)return;
 const {error}=await sb.rpc("publish_manual_market_result",{
  p_market_id:market.id,p_result_date:today,p_value:String(record.value).trim(),
  p_notes:"Manual result from Market Details Chart Editor"
 });
 if(error)throw error;
 emergencyChartDirtyDates.delete(today);
}
async function publish(){try{captureWeekEditor();await publishManualChartEdits();captureMarket();if(marketResultDirty){const market=state.markets.find(x=>x.id===selectedMarketId);const {error:manualError}=await sb.rpc("publish_manual_market_result",{p_market_id:market.id,p_result_date:market.resultDate,p_value:market.result,p_notes:"Manual result from Market Details"});if(manualError)throw manualError;marketResultDirty=false;selectedMarketSavedResult=String(market.result||"");}state.topBanner={description:$("topBannerDescription").value.trim(),imageData:state.topBanner.imageData||""};state.cartoon={imageData:state.cartoon.imageData||""};state.announcement={active:$("announcementActive").checked,title:$("announcementTitle").value.trim()||"ANNOUNCEMENT",message:$("announcementMessage").value.trim()};state.sectionLabels={blogHeading:$("blogHeadingLabel").value.trim(),blogEyebrow:$("blogEyebrowLabel").value.trim(),contactHeading:$("contactHeadingLabel").value.trim(),contactEyebrow:$("contactEyebrowLabel").value.trim(),announcement2Heading:$("announcement2HeadingLabel").value.trim()};state.contactDetails={phone:$("contactPhone").value.trim(),email:$("contactEmail").value.trim()};state.socialLinks={whatsapp:$("socialWhatsapp").value.trim(),instagram:$("socialInstagram").value.trim(),telegram:$("socialTelegram").value.trim(),youtube:$("socialYoutube").value.trim()};state.announcement2={active:!!(state.sectionLabels.announcement2Heading||$("announcement2Message").value.trim()),title:state.sectionLabels.announcement2Heading,message:$("announcement2Message").value.trim()};state.customBlock={active:$("customBlockActive").checked,title:$("customBlockTitle").value.trim(),message:$("customBlockMessage").value.trim()};state.disclaimer={active:$("disclaimerActive").checked,title:$("disclaimerTitle").value.trim()||"DISCLAIMER",paragraphs:[$("disclaimerParagraph1").value.trim(),$("disclaimerParagraph2").value.trim(),$("disclaimerParagraph3").value.trim()]};await preserveLatestMarketResults();status("Saving to Supabase…");const {error}=await sb.from("live_result_data").upsert({id:1,data:state,updated_at:new Date().toISOString()},{onConflict:"id"});if(error)throw error;status("Published successfully. Checking saved data…");const check=await sb.from("live_result_data").select("updated_at").eq("id",1).single();if(check.error)throw check.error;status("Published successfully at "+new Date(check.data.updated_at).toLocaleTimeString("en-IN"));renderPicks();renderSlides();}catch(e){status("Publish failed: "+e.message);}}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginMessage").textContent="Signing in…";const {data,error}=await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error){$("loginMessage").textContent=error.message;return;}if(data.user?.email?.toLowerCase()!==ADMIN_EMAIL){await sb.auth.signOut();$("loginMessage").textContent="This account is not authorized.";return;}await showDashboard(data.user);});
async function showDashboard(user){$("loginCard").hidden=true;$("dashboard").hidden=false;$("signedInAs").textContent="Signed in as "+user.email;try{await loadState();await loadEmergencyConfig();const quickMarket=state.markets.find(m=>m.id===$("quickResultMarket")?.value);if($("quickResultDate"))$("quickResultDate").value=marketResultDate(quickMarket);status("Connected to Supabase.");}catch(e){status("Could not load data: "+e.message);}}
$("logout").addEventListener("click",async()=>{await sb.auth.signOut();$("dashboard").hidden=true;$("loginCard").hidden=false;$("password").value="";});
$("marketSelect").addEventListener("change",e=>selectMarket(e.target.value));
$("quickResultMarket").addEventListener("change",()=>{updateQuickResultCurrent();const m=state.markets.find(x=>x.id===$("quickResultMarket").value);$("quickResultDate").value=marketResultDate(m);});
$("quickResultDate").value=marketResultDate();
$("quickResultForm").addEventListener("submit",async e=>{e.preventDefault();const m=state.markets.find(x=>x.id===$("quickResultMarket").value);const date=$("quickResultDate").value;const value=$("quickResultValue").value.trim();if(!m||!date||!value){status("Choose a market, date and result.");return;}const record={date,value,notes:"Added from Quick Result Update"};m.chartHistory=Array.isArray(m.chartHistory)?m.chartHistory:[];const index=m.chartHistory.findIndex(x=>x.date===date);if(index>=0)m.chartHistory[index]={...m.chartHistory[index],...record};else m.chartHistory.push(record);m.result=value;m.resultDate=date;status("Publishing result and chart update…");try{const {error}=await sb.rpc("publish_manual_market_result",{p_market_id:m.id,p_result_date:date,p_value:value,p_notes:"Added from Quick Result Update"});if(error)throw error;if(selectedMarketId===m.id){$("marketResult").value=value;$("resultDate").value=date;selectedMarketSavedResult=value;marketResultDirty=false;renderHistory();}updateQuickResultCurrent();$("quickResultValue").value="";status("Result and chart published successfully. Emergency publishing is locked for this market-day.");}catch(err){status("Publish failed: "+err.message);}});
$("marketPosition").addEventListener("change",()=>{const market=state.markets.find(m=>m.id===selectedMarketId);if(!market)return;const requested=Math.max(1,Math.min(state.markets.length,Number.parseInt($("marketPosition").value,10)||1));const oldIndex=state.markets.indexOf(market);state.markets.splice(oldIndex,1);state.markets.splice(requested-1,0,market);renderPicks();$("marketPosition").value=String(requested);status("Display position updated. Press Save & Publish Changes to publish the new order.");});
$("addMarketToggle").addEventListener("click",()=>{$("addMarketForm").hidden=!$("addMarketForm").hidden;});
$("addMarketForm").addEventListener("submit",e=>{e.preventDefault();const name=$("newMarketName").value.trim();if(!name)return;if(state.markets.some(m=>m.name.toLowerCase()===name.toLowerCase())){status("A market with this name already exists.");return;}const id="market-"+Date.now().toString(36);state.markets.push({id,name,openTime:$("newMarketOpen").value,closeTime:$("newMarketClose").value,result:"—",active:true,daysPerWeek:[5,6,7].includes(Number($("newMarketDaysPerWeek").value))?Number($("newMarketDaysPerWeek").value):7,chartHistory:[]});$("addMarketForm").reset();$("addMarketForm").hidden=true;selectMarket(id);status("Market added. Press Save & Publish to make it public.");});
["marketName","marketResult","marketOpen","marketClose","marketDaysPerWeek","marketActive","marketHighlightColor"].forEach(id=>$(id).addEventListener("input",()=>{const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;if(id==="marketActive")m.active=$(id).checked;else if(id==="marketName"){m.name=$(id).value;$("selectedMarketTitle").textContent=m.name+" — Details";renderPicks();}else if(id==="marketResult"){m.result=$(id).value;marketResultDirty=String(m.result||"")!==selectedMarketSavedResult;syncResultChart(m);}else if(id==="marketOpen")m.openTime=$(id).value;else if(id==="marketClose")m.closeTime=$(id).value;else if(id==="marketDaysPerWeek"){m.daysPerWeek=[5,6,7].includes(Number($(id).value))?Number($(id).value):7;renderHistory();}else if(id==="marketHighlightColor")m.heroHighlightColor=$(id).value||"";}));
$("chartForm").addEventListener("submit",e=>{e.preventDefault();const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;const date=$("chartDate").value,value=$("chartValue").value.trim();const existing=m.chartHistory.findIndex(x=>x.date===date);const record={date,value,notes:$("chartNotes").value.trim()};if(existing>=0)m.chartHistory[existing]=record;else m.chartHistory.push(record);emergencyChartDirtyDates.add(date);$("chartYear").value=date.slice(0,4);$("chartMonth").value=date.slice(5,7);$("chartWeek").value=weekStartForISO(date);$("chartValue").value="";$("chartNotes").value="";renderHistory();status("Chart history staged. Press Save & Publish.");});
$("chartHistoryList").addEventListener("input",e=>{const el=e.target;if(el.dataset.chartIndex===undefined)return;const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;const filtered=currentFilteredHistory();const record=filtered[Number(el.dataset.chartIndex)];if(record){record[el.dataset.chartKey]=el.value;emergencyChartDirtyDates.add(record.date);}});
$("chartHistoryList").addEventListener("click",e=>{const b=e.target.closest("[data-delete-chart]");if(!b)return;const m=state.markets.find(x=>x.id===selectedMarketId);if(!m)return;const filtered=currentFilteredHistory();const record=filtered[Number(b.dataset.deleteChart)];m.chartHistory=m.chartHistory.filter(x=>x!==record);renderHistory();});
["chartYear","chartMonth","chartWeek"].forEach(id=>$(id).addEventListener("change",renderHistory));
$("slideDate").value=indiaDate();$("chartDate").value=indiaDate();$("resultDate").value=marketResultDate();
$("slideForm").addEventListener("submit",e=>{e.preventDefault();const m=state.markets.find(x=>x.id===$("slideMarket").value);if(!m)return;const date=$("slideDate").value;if(!date){status("Choose a slide date.");return;}state.slides=state.slides.filter(s=>!((s.marketId===m.id||String(s.marketName||"").toLowerCase()===m.name.toLowerCase())&&s.date===date));state.slides.push({marketId:m.id,marketName:m.name,date});renderSlides();status("Market slide staged. Press Save & Publish to schedule it.");});
$("savedSlidesList").addEventListener("click",e=>{const sorted=state.slides.slice().sort((a,b)=>b.date.localeCompare(a.date));const edit=e.target.closest("[data-edit-slide]");if(edit){const s=sorted[Number(edit.dataset.editSlide)];$("slideMarket").value=s.marketId||state.markets.find(m=>m.name===s.marketName)?.id||"";$("slideDate").value=s.date;document.querySelector("[data-panel=slidesPanel]").click();window.scrollTo({top:0,behavior:"smooth"});return;}const b=e.target.closest("[data-delete-slide]");if(!b)return;const s=sorted[Number(b.dataset.deleteSlide)];state.slides=state.slides.filter(x=>x!==s);renderSlides();status("Slide deletion staged. Publish to apply.");});
function compressBannerPhoto(file){return new Promise((resolve,reject)=>{if(!file||!file.type.startsWith("image/")){reject(new Error("Please select an image file."));return;}if(file.size>12*1024*1024){reject(new Error("Choose a photo smaller than 12 MB."));return;}const reader=new FileReader();reader.onerror=()=>reject(new Error("Could not read this photo."));reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error("This image could not be opened."));img.onload=()=>{const scale=Math.min(1,1400/img.width,1100/img.height);const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/jpeg",0.78));};img.src=reader.result;};reader.readAsDataURL(file);});}
$("topBannerPhoto").addEventListener("change",async e=>{const file=e.target.files&&e.target.files[0];if(!file)return;$("topBannerPhotoStatus").textContent="Preparing photo…";try{state.topBanner=state.topBanner||{};state.topBanner.imageData=await compressBannerPhoto(file);$("topBannerPhotoStatus").textContent="Photo ready. Press Save & Publish Changes to publish it.";}catch(err){$("topBannerPhotoStatus").textContent=err.message;e.target.value="";}});
$("removeTopBannerPhoto").addEventListener("click",()=>{state.topBanner=state.topBanner||{};state.topBanner.imageData="";$("topBannerPhoto").value="";$("topBannerPhotoStatus").textContent="Photo removed from the pending changes. Press Save & Publish Changes.";});
$("cartoonPhoto").addEventListener("change",async e=>{const file=e.target.files&&e.target.files[0];if(!file)return;$("cartoonPhotoStatus").textContent="Preparing cartoon image…";try{state.cartoon=state.cartoon||{};state.cartoon.imageData=await compressBannerPhoto(file);$("cartoonPhotoStatus").textContent="Cartoon image ready. Press Save & Publish Changes to publish it.";$("cartoonPreview").replaceChildren();const img=document.createElement("img");img.src=state.cartoon.imageData;img.alt="Cartoon preview";$("cartoonPreview").appendChild(img);}catch(err){$("cartoonPhotoStatus").textContent=err.message;e.target.value="";}});
$("removeCartoonPhoto").addEventListener("click",()=>{state.cartoon=state.cartoon||{};state.cartoon.imageData="";$("cartoonPhoto").value="";$("cartoonPreview").replaceChildren();$("cartoonPhotoStatus").textContent="Cartoon image removed from pending changes. Press Save & Publish Changes.";});
$("blogForm").addEventListener("submit",e=>{e.preventDefault();const title=$("blogTitle").value.trim(),content=$("blogContent").value.trim();if(!title||!content){status("Enter both a blog title and content.");return;}const now=new Date().toISOString();if(editingBlogId){const post=state.blogPosts.find(p=>p.id===editingBlogId);if(post)Object.assign(post,{title,content,published:$("blogPublished").checked,updatedAt:now});}else state.blogPosts.unshift({id:"blog-"+Date.now().toString(36),title,content,published:$("blogPublished").checked,createdAt:now,updatedAt:now});resetBlogForm();renderBlogPosts();status("Blog post saved in pending changes. Press Save & Publish Changes to publish it.");});
$("cancelBlogEdit").addEventListener("click",resetBlogForm);
$("blogPostsList").addEventListener("click",e=>{const edit=e.target.closest("[data-edit-blog]");if(edit){const post=state.blogPosts.find(p=>p.id===edit.dataset.editBlog);if(!post)return;editingBlogId=post.id;$("blogTitle").value=post.title||"";$("blogContent").value=post.content||"";$("blogPublished").checked=post.published!==false;$("saveBlog").textContent="Update Blog Post";return;}const del=e.target.closest("[data-delete-blog]");if(del){state.blogPosts=state.blogPosts.filter(p=>p.id!==del.dataset.deleteBlog);if(editingBlogId===del.dataset.deleteBlog)resetBlogForm();renderBlogPosts();status("Blog deletion staged. Press Save & Publish Changes to apply.");}});

async function loadEmergencyConfig(){
 const marketId=$("emergencyMarket")?.value||(EMERGENCY_MARKET_IDS.has(selectedMarketId)?selectedMarketId:null)||"market-mx287jy0";
 const market=state.markets.find(m=>m.id===marketId);
 if(!market)return;
 $("emergencyConfigStatus").textContent="Loading saved settings…";
 try{
  const {data,error}=await sb.from("emergency_weekly_results").select("*").eq("market_id",marketId).maybeSingle();
  if(error)throw error;
  $("emergencyEnabled").checked=!!data?.enabled;
  $("emergencyOpeningDelay").value=String(data?.opening_delay_minutes??20);
  $("emergencyClosingDelay").value=String(data?.closing_delay_minutes??20);
  $("emergencyWeeklyResults").value=Array.isArray(data?.weekly_results)?data.weekly_results.join("\n"):"";
  $("emergencyConfigStatus").textContent=data?"Saved emergency settings loaded for "+market.name+".":"No emergency settings saved for "+market.name+" yet.";
 }catch(error){$("emergencyConfigStatus").textContent="Could not load emergency settings: "+error.message;}
}
$("emergencyMarket").addEventListener("change",loadEmergencyConfig);
$("emergencyConfigForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const market=state.markets.find(m=>m.id===$("emergencyMarket").value);
 if(!market||!EMERGENCY_MARKET_IDS.has(market.id)){$("emergencyConfigStatus").textContent="Choose one of the three configured emergency markets.";return;}
 const results=$("emergencyWeeklyResults").value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
 if(results.length!==7||results.some(v=>!/^\d{3}-\d{2}-\d{3}$/.test(v))||new Set(results).size!==7){
  $("emergencyConfigStatus").textContent="Enter exactly 7 unique results, each in 000-00-000 format.";return;
 }
 const opening=Number($("emergencyOpeningDelay").value),closing=Number($("emergencyClosingDelay").value);
 if(!Number.isInteger(opening)||opening<0||opening>180||!Number.isInteger(closing)||closing<0||closing>180){
  $("emergencyConfigStatus").textContent="Fallback delays must be whole numbers from 0 to 180.";return;
 }
 const button=$("saveEmergencyConfig");button.disabled=true;$("emergencyConfigStatus").textContent="Saving…";
 try{
  const {error}=await sb.from("emergency_weekly_results").upsert({
   market_id:market.id,market_name:market.name,enabled:$("emergencyEnabled").checked,
   opening_delay_minutes:opening,closing_delay_minutes:closing,weekly_results:results,updated_at:new Date().toISOString()
  },{onConflict:"market_id"});
  if(error)throw error;
  $("emergencyConfigStatus").textContent="Emergency settings saved for "+market.name+". Scheduler remains inactive until server setup is completed.";
 }catch(error){$("emergencyConfigStatus").textContent="Save failed: "+error.message;}
 finally{button.disabled=false;}
});
document.querySelectorAll(".admin-nav [data-panel]").forEach(button=>button.addEventListener("click",()=>{
 if(button.dataset.panel==="emergencyPanel")loadEmergencyConfig();
}));

$("saveAll").addEventListener("click",publish);
sb.auth.getSession().then(({data})=>{if(data.session?.user?.email?.toLowerCase()===ADMIN_EMAIL)showDashboard(data.session.user);});