const STORAGE_KEY = "westethics-app-v1";
const todayKey = () => new Date().toISOString().slice(0,10);
const defaultState = {checks:{},nutrition:{},checkins:[]};
function loadState(){try{return {...defaultState,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")}}catch{return {...defaultState}}}
let state=loadState();
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
$("#today-date").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"});
function showTab(name){$$(".tab").forEach(button=>button.classList.toggle("active",button.dataset.tab===name));$$(".view").forEach(view=>view.classList.toggle("active",view.id===name));}
$$(".tab").forEach(button=>button.addEventListener("click",()=>showTab(button.dataset.tab)));
function renderChecks(){const checks=state.checks[todayKey()]||{};$$("[data-check]").forEach(input=>input.checked=!!checks[input.dataset.check]);const count=Object.values(checks).filter(Boolean).length;$("#check-count").textContent=count+" / 5";}
$$("[data-check]").forEach(input=>input.addEventListener("change",()=>{state.checks[todayKey()]={...(state.checks[todayKey()]||{}),[input.dataset.check]:input.checked};saveState();renderChecks()}));
function renderNutrition(){const data=state.nutrition[todayKey()]||{};["calories","protein","carbs","fat"].forEach(key=>$("#"+key).value=data[key]??"");}
$("#nutrition-form").addEventListener("submit",event=>{event.preventDefault();const data={};["calories","protein","carbs","fat"].forEach(key=>data[key]=Number($("#"+key).value||0));state.nutrition[todayKey()]=data;saveState();$("#nutrition-message").textContent="Daily intake saved on this device.";});
function renderHistory(){const body=$("#history-body");if(!state.checkins.length){body.innerHTML='<tr><td colspan="4" class="empty">No check-ins yet. Add your first entry above.</td></tr>';return;}body.innerHTML=[...state.checkins].reverse().map(item=>'<tr><td>'+escapeHtml(item.date)+'</td><td>Week '+item.week+'</td><td>'+item.weight.toFixed(1)+' kg</td><td>'+item.waist.toFixed(1)+' cm</td></tr>').join("");}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
$("#progress-form").addEventListener("submit",event=>{event.preventDefault();const item={date:todayKey(),week:Number($("#week").value),weight:Number($("#weight").value),waist:Number($("#waist").value)};if(!Number.isFinite(item.weight)||!Number.isFinite(item.waist))return;state.checkins.push(item);saveState();renderHistory();event.target.reset();$("#week").value=Math.min(12,item.week+1);});
renderChecks();renderNutrition();renderHistory();