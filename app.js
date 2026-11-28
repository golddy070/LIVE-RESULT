const markets=[{name:"KALYAN",result:"***-*"},
{name:"MILAN DAY",result:"***-*"},
{name:"RAJDHANI",result:"***-*"},
{name:"MAIN BAZAAR",result:"***-*"},
{name:"SHRIDEVI",result:"***-*"},
{name:"PADMAVATI",result:"***-*"}];
const translations={
 en:{title:"Today's Results",notice:"Demo display — results are sample placeholders until connected to verified data.",fun:"Fun Zone",description:"A random number game for entertainment only. Not connected to market results.",generate:"Generate",chart:"Chart"},
 hi:{title:"आज के परिणाम",notice:"डेमो प्रदर्शन — सत्यापित डेटा जुड़ने तक परिणाम केवल नमूना हैं।",fun:"मनोरंजन क्षेत्र",description:"केवल मनोरंजन के लिए यादृच्छिक संख्या खेल। बाजार परिणामों से जुड़ा नहीं है।",generate:"बनाएं",chart:"चार्ट"},
 mr:{title:"आजचे निकाल",notice:"डेमो प्रदर्शन — सत्यापित डेटा जोडले जाईपर्यंत निकाल नमुना आहेत.",fun:"मनोरंजन विभाग",description:"फक्त मनोरंजनासाठी यादृच्छिक क्रमांकाचा खेळ. बाजार निकालांशी जोडलेला नाही.",generate:"तयार करा",chart:"चार्ट"}
};
const $=id=>document.getElementById(id);
function renderMarkets(){ $("markets").innerHTML=markets.map((m,i)=>`<article class="market"><div><h2>${m.name}</h2><div class="result">${m.result}</div></div><button type="button" data-chart="${i}">CHART</button></article>`).join("");}
function setLanguage(lang){const t=translations[lang]||translations.en;$("pageTitle").textContent=t.title;$("notice").textContent=t.notice;$("funTitle").textContent=t.fun;$("funDescription").textContent=t.description;$("spinButton").textContent=t.generate;$("chartTitle").textContent=t.chart;document.querySelectorAll("[data-chart]").forEach(b=>b.textContent=t.chart.toUpperCase());}
renderMarkets();$("language").addEventListener("change",e=>setLanguage(e.target.value));
$("markets").addEventListener("click",e=>{const b=e.target.closest("[data-chart]");if(!b)return;$("chartTitle").textContent=markets[Number(b.dataset.chart)].name+" — CHART";$("chartDialog").showModal();});
$("closeChart").addEventListener("click",()=>$("chartDialog").close());
$("spinButton").addEventListener("click",()=>$("randomNumber").textContent=String(Math.floor(Math.random()*1000)).padStart(3,"0"));