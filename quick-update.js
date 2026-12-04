const SUPABASE_URL="https://mazmpqbenduljkklkstm.supabase.co";
const SUPABASE_KEY="sb_publishable_G4erXVdOECXxkCIJpJvyQ_WSAq7aTX";
const ADMIN_EMAIL="golddy070@gmail.com";
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
let liveState=null;
const LAST_MARKET_KEY="lr-quick-update-last-market";
function indiaDate(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function indiaTime(){return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());}
function marketTime(m){return String(m.closeTime||m.openTime||"23:59").slice(0,5);}
function orderedMarkets(markets){return markets.filter(m=>m.active!==false).slice().sort((a,b)=>marketTime(a).localeCompare(marketTime(b))||String(a.name).localeCompare(String(b.name)));}
function chooseNextByClock(markets){const list=orderedMarkets(markets);if(!list.length)return "";const now=indiaTime();return (list.find(m=>marketTime(m)>=now)||list[0]).id;}
function chooseAfter(markets,currentId){const list=orderedMarkets(markets);if(!list.length)return "";const i=list.findIndex(m=>m.id===currentId);return list[(i+1+list.length)%list.length].id;}
function showStatus(message){$("status").textContent=message;}
function renderMarkets(preferred){const list=orderedMarkets(liveState?.markets||[]);$("market").innerHTML=list.map(m=>'<option value="'+String(m.id).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'">'+String(m.name).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</option>').join("");if(!list.length){showStatus("No active markets");$("submit").disabled=true;return;}const saved=preferred||localStorage.getItem(LAST_MARKET_KEY);const id=list.some(m=>m.id===saved)?saved:chooseNextByClock(list);$("market").value=id;localStorage.setItem(LAST_MARKET_KEY,id);}
async function readState(){const {data,error}=await sb.from("live_result_data").select("data").eq("id",1).maybeSingle();if(error)throw error;if(!data?.data)throw new Error("Market data is not available.");return data.data;}
async function init(){try{const {data,error}=await sb.auth.getSession();if(error)throw error;const user=data.session?.user;if(!user||user.email?.toLowerCase()!==ADMIN_EMAIL){$("login").style.display="block";return;}liveState=await readState();if(!Array.isArray(liveState.markets))throw new Error("Market list is unavailable.");$("quick").hidden=false;renderMarkets();$("market").addEventListener("change",()=>localStorage.setItem(LAST_MARKET_KEY,$("market").value));$("submit").addEventListener("click",publishResult);$("result").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();publishResult();}});$("result").focus();}catch(e){$("login").style.display="block";$("login").textContent=e.message+" — open admin login and try again.";}}
async function publishResult(){const marketId=$("market").value;const value=$("result").value.trim();if(!marketId||!/^\\d{3}-\\d{1,2}(?:-\\d{3})?$/.test(value)){showStatus("Enter result as 000-00-000 or 000-0.");$("result").focus();return;}const button=$("submit");if(button.disabled)return;button.disabled=true;showStatus("Saving…");try{
const state=await readState();const market=state.markets?.find(m=>m.id===marketId);if(!market)throw new Error("Selected market no longer exists.");
const date=indiaDate();market.result=value;market.resultDate=date;market.chartHistory=Array.isArray(market.chartHistory)?market.chartHistory:[];
const record={date,value,notes:"Added from LIVE RESULT Quick Update"};const existing=market.chartHistory.findIndex(r=>r.date===date);if(existing>=0)market.chartHistory[existing]={...market.chartHistory[existing],...record};else market.chartHistory.push(record);
const {error}=await sb.from("live_result_data").upsert({id:1,data:state,updated_at:new Date().toISOString()},{onConflict:"id"});if(error)throw error;
const check=await sb.from("live_result_data").select("updated_at").eq("id",1).single();if(check.error)throw check.error;
liveState=state;const next=chooseAfter(state.markets,marketId);renderMarkets(next);$("result").value="";showStatus("Saved");$("result").focus();
}catch(e){showStatus("Save failed: "+e.message);}finally{button.disabled=false;}}
init();