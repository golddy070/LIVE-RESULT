const SUPABASE_URL="https://mazmpqbenduljkklkstm.supabase.co";
const SUPABASE_KEY="sb_publishable_G4erXVdOECXxkCI6JpJvyQ_WSAq7aTX";
const ADMIN_EMAIL="golddy070@gmail.com";
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const defaults=[
["SRIDEVI","11:25","12:25"],["PADMAVATI","11:40","12:40"],["TIME BAZAR","12:50","13:50"],["SOLAPUR DAY","13:20","14:20"],["MILAN DAY","14:55","16:55"],["RAJDHANI DAY","15:00","17:00"],["KALYAN","16:00","18:00"],["SRIDEVI NIGHT","19:00","20:00"],["PADMAVTI NIGHT","19:50","20:50"],["SOLAPUR NIGHT","20:20","21:20"],["MILAN NIGHT","20:55","22:55"],["KALYAN NIGHT","21:25","23:25"],["RAJDHANI NIGHT","21:25","23:40"],["MAIN BAZAR","21:50","00:10"]];
let state={markets:defaults.map(([name,openTime,closeTime])=>({name,openTime,closeTime,result:"—",active:true})),announcement:{active:false,title:"ANNOUNCEMENT",message:""},slides:[]};
const $=id=>document.getElementById(id);
function indiaDate(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function status(t){$("saveStatus").textContent=t;}
function safe(v){return String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function render(){
 $("marketEditor").innerHTML=state.markets.map((m,i)=>'<div class="market-edit"><label class="market-name">Market<input data-i="'+i+'" data-k="name" value="'+safe(m.name)+'"></label><label>Open (IST)<input data-i="'+i+'" data-k="openTime" type="time" value="'+safe(m.openTime)+'"></label><label>Close (IST)<input data-i="'+i+'" data-k="closeTime" type="time" value="'+safe(m.closeTime)+'"></label><label>Latest result<input data-i="'+i+'" data-k="result" value="'+safe(m.result)+'" maxlength="40"></label><label class="active-field"><span><input data-i="'+i+'" data-k="active" type="checkbox" style="width:auto" '+(m.active!==false?'checked':'')+'> Active</span></label></div>').join("");
 $("slideMarket").innerHTML=state.markets.map((m,i)=>'<option value="'+i+'">'+safe(m.name)+'</option>').join("");
 $("announcementActive").checked=!!state.announcement?.active;$("announcementTitle").value=state.announcement?.title||"";$("announcementMessage").value=state.announcement?.message||"";
}
async function loadState(){
 const {data,error}=await sb.from("live_result_data").select("data").eq("id",1).maybeSingle();
 if(error)throw error;
 if(data?.data){const d=data.data;state={...state,...d};}
 render();
}
async function publish(){
 status("Saving…");
 document.querySelectorAll("#marketEditor [data-i]").forEach(el=>{const m=state.markets[Number(el.dataset.i)];if(el.dataset.k==="active")m.active=el.checked;else m[el.dataset.k]=el.value;});
 state.announcement={active:$("announcementActive").checked,title:$("announcementTitle").value.trim()||"ANNOUNCEMENT",message:$("announcementMessage").value.trim()};
 const {error}=await sb.from("live_result_data").upsert({id:1,data:state,updated_at:new Date().toISOString()},{onConflict:"id"});
 if(error){status("Save failed: "+error.message);return;}
 status("Published successfully. Homepage data is now updated.");
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginMessage").textContent="Signing in…";const {data,error}=await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error){$("loginMessage").textContent=error.message;return;}if(data.user?.email?.toLowerCase()!==ADMIN_EMAIL){await sb.auth.signOut();$("loginMessage").textContent="This account is not authorized as the site admin.";return;}await showDashboard(data.user);});
async function showDashboard(user){$("loginCard").hidden=true;$("dashboard").hidden=false;$("signedInAs").textContent="Signed in as "+user.email;try{await loadState();status("Connected to Supabase.");}catch(e){status("Could not load data: "+e.message);}}
$("logout").addEventListener("click",async()=>{await sb.auth.signOut();$("dashboard").hidden=true;$("loginCard").hidden=false;$("password").value="";});
$("marketEditor").addEventListener("input",e=>{const el=e.target;if(!el.dataset.i||el.dataset.k==="active")return;state.markets[Number(el.dataset.i)][el.dataset.k]=el.value;});
$("marketEditor").addEventListener("change",e=>{const el=e.target;if(el.dataset.k==="active")state.markets[Number(el.dataset.i)].active=el.checked;});
$("slideForm").addEventListener("submit",e=>{e.preventDefault();const i=Number($("slideMarket").value),m=state.markets[i];state.slides=(state.slides||[]).filter(s=>s.marketName!==m.name);state.slides.push({marketName:m.name,date:indiaDate(),title:$("slideTitle").value.trim()||m.name,lead:$("slideLead").value.trim(),line1:$("slideLine1").value.trim(),line2:$("slideLine2").value.trim(),line3:$("slideLine3").value.trim()});status("Slide staged. Tap Save & Publish to publish it.");});
$("saveAll").addEventListener("click",publish);
sb.auth.getSession().then(({data})=>{if(data.session?.user?.email?.toLowerCase()===ADMIN_EMAIL)showDashboard(data.session.user);});
