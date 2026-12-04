const SUPABASE_URL="https://mazmpqbenduljkklkstm.supabase.co";
const SUPABASE_KEY="sb_publishable_G4erXVdOECXxkCI6JpJvyQ_WSAq7aTX";
const ADMIN_EMAIL="golddy070@gmail.com";
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
let liveState=null;
const LAST_MARKET_KEY="lr-quick-update-last-market";
function indiaDate(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function indiaTime(){return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());}
function marketResultDate(m){
 const today=indiaDate();
 if(String(m?.name||"").trim().toUpperCase()!=="MAIN BAZAR"||indiaTime()>"02:00")return today;
 const [year,month,day]=today.split("-").map(Number);
 return new Date(Date.UTC(year,month-1,day-1)).toISOString().slice(0,10);
}
function marketTime(m){return String(m.closeTime||m.openTime||"23:59").slice(0,5);}
function orderedMarkets(markets){return markets.filter(m=>m.active!==false).slice().sort((a,b)=>marketTime(a).localeCompare(marketTime(b))||String(a.name).localeCompare(String(b.name)));}
function chooseNextByClock(markets){const list=orderedMarkets(markets);if(!list.length)return "";const now=indiaTime();return (list.find(m=>marketTime(m)>=now)||list[0]).id;}
function chooseAfter(markets,currentId){const list=orderedMarkets(markets);if(!list.length)return "";const i=list.findIndex(m=>m.id===currentId);return list[(i+1+list.length)%list.length].id;}
function showStatus(message){$("status").textContent=message;}
function renderMarkets(preferred){
const list=orderedMarkets(liveState?.markets||[]);
const select=$("market"),menu=$("marketMenu"),label=$("marketLabel");
select.innerHTML="";
menu.innerHTML="";
list.forEach(m=>{
const option=document.createElement("option");option.value=m.id;option.textContent=m.name;select.appendChild(option);
const item=document.createElement("button");item.type="button";item.className="market-option";item.textContent=m.name;item.setAttribute("role","option");
item.addEventListener("click",()=>{select.value=m.id;select.dispatchEvent(new Event("change"));menu.hidden=true;$("marketToggle").setAttribute("aria-expanded","false");});
menu.appendChild(item);
});
if(!list.length){showStatus("No active markets");$("submit").disabled=true;label.textContent="No active markets";return;}
const saved=preferred||localStorage.getItem(LAST_MARKET_KEY);
const id=list.some(m=>m.id===saved)?saved:chooseNextByClock(list);
select.value=id;label.textContent=list.find(m=>m.id===id)?.name||"Select market";
[...menu.children].forEach((item,i)=>item.classList.toggle("selected",list[i].id===id));
localStorage.setItem(LAST_MARKET_KEY,id);
}
async function readState(){const {data,error}=await sb.from("live_result_data").select("data").eq("id",1).maybeSingle();if(error)throw error;if(!data?.data)throw new Error("Market data is not available.");return data.data;}
async function loadQuickUpdate(){
try{
liveState=await readState();
if(!Array.isArray(liveState.markets))throw new Error("Market list is unavailable.");
$("login").hidden=true;
$("quick").hidden=false;
renderMarkets();
$("market").addEventListener("change",()=>{localStorage.setItem(LAST_MARKET_KEY,$("market").value);const chosen=[...$("market").options].find(o=>o.value===$("market").value);$("marketLabel").textContent=chosen?.textContent||"Select market";[...$("marketMenu").children].forEach((item,i)=>item.classList.toggle("selected",item.textContent===chosen?.textContent));});
$("marketToggle").addEventListener("click",()=>{const menu=$("marketMenu");menu.hidden=!menu.hidden;$("marketToggle").setAttribute("aria-expanded",String(!menu.hidden));});
document.addEventListener("click",e=>{if(!e.target.closest(".market-picker")){$("marketMenu").hidden=true;$("marketToggle").setAttribute("aria-expanded","false");}});
$("submit").addEventListener("click",publishResult);
$("pasteButton").addEventListener("click",async()=>{
  const button=$("pasteButton");
  button.disabled=true;
  try{
    let pasted="";
    if(window.AndroidClipboard&&typeof window.AndroidClipboard.pasteText==="function"){
      pasted=window.AndroidClipboard.pasteText();
    }else if(navigator.clipboard&&navigator.clipboard.readText){
      pasted=await navigator.clipboard.readText();
    }else{
      throw new Error("Clipboard paste is not available on this device.");
    }
    pasted=String(pasted||"").trim();
    if(!pasted)throw new Error("Clipboard is empty. Copy a result first.");
    const digits=pasted.replace(/\\D/g,"");
    if(digits.length===8)pasted=digits.slice(0,3)+"-"+digits.slice(3,5)+"-"+digits.slice(5);
    else if(digits.length===7)pasted=digits.slice(0,3)+"-"+digits.slice(3,4)+"-"+digits.slice(4);
    $("result").value=pasted;
    $("result").focus();
    showStatus("Pasted from clipboard. Check the result, then submit.");
  }catch(e){showStatus(e.message||"Unable to paste from clipboard.");}
  finally{button.disabled=false;}
});
$("result").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();publishResult();}});
$("result").focus();
}catch(e){$("quick").hidden=true;$("login").hidden=false;$("loginMessage").textContent=e.message+" — please try again.";}
}
async function init(){
try{
const {data,error}=await sb.auth.getSession();if(error)throw error;
const user=data.session?.user;
if(!user||user.email?.toLowerCase()!==ADMIN_EMAIL){$("login").hidden=false;return;}
await loadQuickUpdate();
}catch(e){$("login").hidden=false;$("loginMessage").textContent=e.message;}
}
$("quickLoginForm").addEventListener("submit",async e=>{
e.preventDefault();
const button=$("loginSubmit");button.disabled=true;button.textContent="SIGNING IN…";
$("loginMessage").textContent="";
try{
const email=$("loginEmail").value.trim();
const password=$("loginPassword").value;
const {data,error}=await sb.auth.signInWithPassword({email,password});
if(error)throw error;
if(data.user?.email?.toLowerCase()!==ADMIN_EMAIL){await sb.auth.signOut();throw new Error("This account is not authorized for admin access.");}
await loadQuickUpdate();
}catch(err){$("loginMessage").textContent=err.message||"Sign in failed.";}
finally{button.disabled=false;button.textContent="SIGN IN";}
});
async function publishResult(){const marketId=$("market").value;const value=$("result").value.trim();const validNumber=/^\d{3}-\d{1,2}(?:-\d{3})?$/.test(value);const validText=/[^\d\s-]/.test(value)&&value.length<=40;if(!marketId||(!validNumber&&!validText)){showStatus("Enter a valid number result or a holiday message (up to 40 characters).");$("result").focus();return;}const button=$("submit");if(button.disabled)return;button.disabled=true;showStatus("Saving…");try{
const state=await readState();const market=state.markets?.find(m=>m.id===marketId);if(!market)throw new Error("Selected market no longer exists.");
const date=marketResultDate(market);market.result=value;market.resultDate=date;market.chartHistory=Array.isArray(market.chartHistory)?market.chartHistory:[];
const record={date,value,notes:"Added from LIVE RESULT Quick Update"};const existing=market.chartHistory.findIndex(r=>r.date===date);if(existing>=0)market.chartHistory[existing]={...market.chartHistory[existing],...record};else market.chartHistory.push(record);
const {error}=await sb.from("live_result_data").upsert({id:1,data:state,updated_at:new Date().toISOString()},{onConflict:"id"});if(error)throw error;
const check=await sb.from("live_result_data").select("updated_at").eq("id",1).single();if(check.error)throw check.error;
liveState=state;const next=chooseAfter(state.markets,marketId);renderMarkets(next);$("result").value="";showStatus("Saved");$("result").focus();
}catch(e){showStatus("Save failed: "+e.message);}finally{button.disabled=false;}}
init();