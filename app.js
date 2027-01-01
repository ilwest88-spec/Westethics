const STORAGE_KEY = "westethics-app-v1";
const todayKey = () => {
 const now = new Date();
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
};
const defaultState = {checks:{},nutrition:{},checkins:[],workouts:[],customExercises:[]};
function loadState(){
 try{
  const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
  return {...defaultState,...saved,checks:saved.checks&&typeof saved.checks==="object"?saved.checks:{},nutrition:saved.nutrition&&typeof saved.nutrition==="object"?saved.nutrition:{},checkins:Array.isArray(saved.checkins)?saved.checkins:[],workouts:Array.isArray(saved.workouts)?saved.workouts:[],customExercises:Array.isArray(saved.customExercises)?saved.customExercises:[]};
 }catch{return {...defaultState};}
}
let state=loadState();
function saveState(){
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true;}
 catch(error){console.error("WESTETHICS storage error",error);return false;}
}
function announceStorageFailure(target){
 if(!saveState()) target.textContent="Unable to save: browser storage may be full or disabled. Export/backup your data before closing this page.";
}
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
$("#today-date").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"});
function showTab(name){
 $(".tab").forEach(button=>{
  const selected=button.dataset.tab===name;
  button.classList.toggle("active",selected);
  button.setAttribute("aria-selected",String(selected));
  button.tabIndex=selected?0:-1;
 });
 $(".view").forEach(view=>view.classList.toggle("active",view.id===name));
}
$(".tab").forEach((button,index,buttons)=>{
 button.addEventListener("click",()=>showTab(button.dataset.tab));
 button.addEventListener("keydown",event=>{
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
  event.preventDefault();
  const next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(index+(event.key==="ArrowRight"?1:-1)+buttons.length)%buttons.length;
  showTab(buttons[next].dataset.tab);buttons[next].focus();
 });
});
$(".tab.active").tabIndex=0;
$(".tab:not(.active)").forEach(button=>button.tabIndex=-1);
function renderChecks(){const checks=state.checks[todayKey()]||{};$$("[data-check]").forEach(input=>input.checked=!!checks[input.dataset.check]);const count=Object.values(checks).filter(Boolean).length;$("#check-count").textContent=count+" / 5";}
$$("[data-check]").forEach(input=>input.addEventListener("change",()=>{state.checks[todayKey()]={...(state.checks[todayKey()]||{}),[input.dataset.check]:input.checked};saveState();renderChecks()}));
function renderNutrition(){const data=state.nutrition[todayKey()]||{};["calories","protein","carbs","fat"].forEach(key=>$("#"+key).value=data[key]??"");}
$("#nutrition-form").addEventListener("submit",event=>{
 event.preventDefault();
 const keys=["calories","protein","carbs","fat"],data={};
 for(const key of keys){
  const field=$("#"+key),value=Number(field.value);
  if(field.value.trim()===""||!Number.isFinite(value)||value<0||value>10000){
   $("#nutrition-message").textContent="Enter a valid non-negative value for every nutrition field.";field.focus();return;
  }
  data[key]=value;
 }
 state.nutrition[todayKey()]=data;
 $("#nutrition-message").textContent=saveState()?"Daily intake saved on this device.":"Unable to save. Check browser storage settings.";
});
function signedWeightChange(change){if(Math.abs(change)<0.05)return {label:"0.0 kg",word:"No change",cls:"weight-neutral"};return change<0?{label:Math.abs(change).toFixed(1)+" kg",word:"Lost",cls:"weight-loss"}:{label:"+"+change.toFixed(1)+" kg",word:"Gained",cls:"weight-gain"};}
function sortedCheckins(){return [...state.checkins].sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a.id||0)-(b.id||0));}
function renderHistory(){
 const body=$("#history-body"),items=sortedCheckins();
 if(!items.length){body.innerHTML='<tr><td colspan="5" class="empty">No check-ins yet. Add your first entry above.</td></tr>';$("#previous-weight").textContent="—";$("#weekly-change").textContent="—";$("#weekly-change-note").textContent="Add another weigh-in to compare";$("#total-change").textContent="—";$("#total-change-note").textContent="Compared with first weigh-in";$("#current-weight").textContent="—";return;}
 const latest=items[items.length-1],previous=items.length>1?items[items.length-2]:null,first=items[0];
 $("#previous-weight").textContent=previous?previous.weight.toFixed(1)+" kg":"—";
 $("#current-weight").textContent=latest.weight.toFixed(1)+" kg";
 if(previous){const change= signedWeightChange(latest.weight-previous.weight);$("#weekly-change").textContent=change.label;$("#weekly-change").className=change.cls;const days=Math.round((new Date(latest.date+"T12:00:00")-new Date(previous.date+"T12:00:00"))/86400000);$("#weekly-change-note").textContent=change.word+" over "+days+" day"+(days===1?"":"s");}else{$("#weekly-change").textContent="—";$("#weekly-change").className="";$("#weekly-change-note").textContent="Your next weigh-in gives the first comparison";}
 const total=signedWeightChange(latest.weight-first.weight);$("#total-change").textContent=total.label;$("#total-change").className=total.cls;$("#total-change-note").textContent=total.word+" since first weigh-in";
 body.innerHTML=[...items].reverse().map((item,reverseIndex)=>{const index=items.length-1-reverseIndex,prev=index>0?items[index-1]:null;const change=prev?signedWeightChange(item.weight-prev.weight):null;return '<tr><td>'+escapeHtml(item.date||"—")+'</td><td>Week '+item.week+'</td><td>'+item.weight.toFixed(1)+' kg</td><td class="'+(change?change.cls:"")+'">'+(change?change.word+" "+change.label:"Baseline")+'</td><td>'+(Number.isFinite(item.waist)?item.waist.toFixed(1)+" cm":"—")+'</td></tr>';}).join("");
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
$("#checkin-date").value=todayKey();$("#checkin-date").max=todayKey();
$("#progress-form").addEventListener("submit",event=>{
 event.preventDefault();
 const date=$("#checkin-date").value,week=Number($("#week").value),weight=Number($("#weight").value),waistValue=$("#waist").value,waist=waistValue===""?null:Number(waistValue);
 if(!date||date>todayKey()){$("#checkin-message").textContent="Choose a valid weigh-in date that is not in the future.";return;}
 if(!Number.isInteger(week)||week<1||week>12){$("#checkin-message").textContent="Programme week must be between 1 and 12.";return;}
 if(!Number.isFinite(weight)||weight<30||weight>300){$("#checkin-message").textContent="Enter a valid weight between 30 and 300 kg.";return;}
 if(waist!==null&&(!Number.isFinite(waist)||waist<40||waist>200)){$("#checkin-message").textContent="Enter a valid waist measurement between 40 and 200 cm.";return;}
 const existing=state.checkins.findIndex(item=>item.date===date);
 const item={id:existing>=0?state.checkins[existing].id:Date.now(),date,week,weight,waist};
 if(existing>=0)state.checkins[existing]=item;else state.checkins.push(item);
 const saved=saveState();renderHistory();
 $("#checkin-message").textContent=saved?(existing>=0?"That date's weigh-in was updated.":"Weekly weigh-in saved. Your change has been calculated."):"Unable to save. Check browser storage settings.";
 if(saved){$("#weight").value="";$("#waist").value="";$("#week").value=Math.min(12,week+1);$("#checkin-date").value=todayKey();}
});

// Exercise logging and evidence-informed double progression.
const EXERCISES = [
 ["Barbell bench press",6,10],["Dumbbell bench press",6,10],["Chest-supported row",8,12],["Incline dumbbell press",8,12],["Lat pulldown",10,12],["Lateral raise",12,15],["Triceps extension",10,15],["Biceps curl",10,15],
 ["Squat",6,10],["Leg press",6,10],["Romanian deadlift",8,10],["Split squat",8,10],["Leg curl",10,15],["Calf raise",12,15],
 ["Trap-bar deadlift",5,8],["Dumbbell shoulder press",8,10],["Seated cable row",10,12],["Goblet squat",10,12],["Chest fly",12,15],["Plank",20,60],["Dead bug",8,12]
];
let activeExercise = "";
function allExercises(){return [...EXERCISES.map(x=>x[0]),...state.customExercises].filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a.localeCompare(b));}
function rangeFor(name){return EXERCISES.find(x=>x[0]===name)?.slice(1)||[8,12];}
function previousSession(name){return [...state.workouts].filter(w=>w.exercise===name).sort((a,b)=>b.date.localeCompare(a.date)||(b.id||0)-(a.id||0))[0]||null;}
function recommendation(name){
 const prev=previousSession(name), [min,max]=rangeFor(name);
 if(!prev)return {title:"First session: establish your baseline",detail:`Choose a load you can lift for ${min}–${max} controlled reps while keeping about 2–3 reps in reserve. Record every working set.`,weight:null};
 const sets=prev.sets.filter(s=>s.weight>0&&s.reps>0);
 if(!sets.length)return {title:"No usable set history yet",detail:"Log working weights and reps to unlock a personalised recommendation.",weight:null};
 const allTop=sets.length>=2&&sets.every(s=>s.reps>=max&&s.rir>=2);
 const sameLoad=sets.every(s=>s.weight===sets[0].weight);
 if(allTop&&sameLoad){
  const increment=Math.max(0.5,Math.round(sets[0].weight*0.025*2)/2);
  const next=Math.round((sets[0].weight+increment)*10)/10;
  return {title:`Progression suggested: ${next} kg`,detail:`Last time you completed all logged sets at ${sets[0].weight} kg for at least ${max} reps with 2+ reps in reserve. Increase by ${increment} kg and build reps again within ${min}–${max}.`,weight:next};
 }
 const sameLoad=sets.every(s=>s.weight===sets[0].weight);
 const load=sets[0].weight;
 return {title:sameLoad?`Repeat ${load} kg and build reps`:"Keep your current set-by-set loads",detail:`Last session: ${sets.map(s=>s.weight+" kg × "+s.reps+" (RIR "+s.rir+")").join(" · ")}. Aim to add a controlled rep where possible while staying in the ${min}–${max} range. Keep each set at its current load for now.`,weight:sameLoad?load:null};
}
function renderExerciseOptions(){
 const select=$("#exercise-select"), list=allExercises(), old=activeExercise;
 select.innerHTML=list.map(name=>'<option value="'+escapeHtml(name)+'">'+escapeHtml(name)+'</option>').join("");
 activeExercise=list.includes(old)?old:list[0];select.value=activeExercise;
 renderSetRows();renderRecommendation();renderWorkoutHistory();
}
function renderSetRows(prefill){
 const name=activeExercise, prev=previousSession(name), rec=recommendation(name), [min,max]=rangeFor(name);
 const sets=prefill|| (prev?prev.sets.map(s=>({weight:s.weight,reps:s.reps,rir:s.rir})):Array.from({length:3},()=>({weight:rec.weight??"",reps:"",rir:2})));
 $("#set-rows").innerHTML=sets.map((s,i)=>'<tr><td>'+(i+1)+'</td><td><input aria-label="Set '+(i+1)+' weight in kilograms" class="set-weight" type="number" min="0" step="0.5" value="'+(s.weight??"")+'" placeholder="kg"></td><td><input aria-label="Set '+(i+1)+' reps" class="set-reps" type="number" min="1" max="100" step="1" value="'+(s.reps??"")+'" placeholder="'+min+'–'+max+'"></td><td><select class="set-rir" aria-label="Set '+(i+1)+' reps in reserve">'+[0,1,2,3,4,5].map(v=>'<option value="'+v+'" '+(Number(s.rir??2)===v?"selected":"")+'>'+v+'</option>').join("")+'</select></td><td><button class="remove-set" type="button" aria-label="Remove set">×</button></td></tr>').join("");
 $$("#set-rows .remove-set").forEach(button=>button.addEventListener("click",()=>{if($("#set-rows").children.length>1){button.closest("tr").remove();renumberSets();}}));
}
function renumberSets(){$$("#set-rows tr").forEach((row,i)=>row.cells[0].textContent=i+1);}
function readCurrentSets(){return $$("#set-rows tr").map(row=>({weight:Number(row.querySelector(".set-weight").value),reps:Number(row.querySelector(".set-reps").value),rir:Number(row.querySelector(".set-rir").value)}));}
function renderRecommendation(){const rec=recommendation(activeExercise);$("#exercise-guidance").innerHTML='<strong>'+escapeHtml(rec.title)+'</strong><p>'+escapeHtml(rec.detail)+'</p><small>Target range: '+rangeFor(activeExercise).join("–")+' reps · controlled technique · usually 2–3 RIR</small>';}
function renderWorkoutHistory(){
 const items=[...state.workouts].filter(w=>w.exercise===activeExercise).sort((a,b)=>b.date.localeCompare(a.date)||(b.id||0)-(a.id||0)).slice(0,5);
 $("#workout-history-list").innerHTML=items.length?items.map(w=>'<div class="history-entry"><span><b>'+escapeHtml(w.date)+'</b><small>'+w.sets.map(s=>s.weight+' kg × '+s.reps+' · RIR '+s.rir).join(' / ')+'</small></span><span class="history-volume">'+w.sets.reduce((sum,s)=>sum+s.weight*s.reps,0).toLocaleString()+' kg</span></div>').join(""):'<p class="empty-history">No saved sessions for this exercise yet.</p>';
}
$("#exercise-select").addEventListener("change",()=>{activeExercise=$("#exercise-select").value;renderSetRows();renderRecommendation();renderWorkoutHistory();$("#workout-message").textContent="";});
$("#add-set").addEventListener("click",()=>{const sets=readCurrentSets();sets.push({weight:sets.at(-1)?.weight??"",reps:"",rir:2});renderSetRows(sets);});
$("#add-exercise").addEventListener("click",()=>{const field=$("#custom-exercise"),name=field.value.trim();if(!name)return;if(!allExercises().some(x=>x.toLowerCase()===name.toLowerCase()))state.customExercises.push(name);activeExercise=name;saveState();field.value="";renderExerciseOptions();$("#exercise-select").value=activeExercise;});
$("#save-workout").addEventListener("click",()=>{
 const sets=readCurrentSets(),date=$("#workout-date").value||todayKey();
 if(!date||date>todayKey()){$("#workout-message").textContent="Choose a valid session date that is not in the future.";return;}
 if(!sets.length||sets.some(s=>!Number.isFinite(s.weight)||s.weight<=0||!Number.isInteger(s.reps)||s.reps<1||s.reps>100||!Number.isInteger(s.rir)||s.rir<0||s.rir>5)){
  $("#workout-message").textContent="Enter a valid weight, reps (1–100) and RIR (0–5) for every set before saving.";return;
 }
 state.workouts.push({id:Date.now(),date,exercise:activeExercise,sets});
 const saved=saveState();
 if(saved){renderRecommendation();renderWorkoutHistory();$("#workout-message").textContent="Session saved. Your next-session recommendation has been updated.";}
 else $("#workout-message").textContent="Unable to save. Check browser storage settings.";
});
function isPlainObject(value){return value!==null&&typeof value==="object"&&!Array.isArray(value);}
function validateBackup(data){
 if(!isPlainObject(data)||!isPlainObject(data.checks)||!isPlainObject(data.nutrition)||!Array.isArray(data.checkins)||!Array.isArray(data.workouts)||!Array.isArray(data.customExercises))return false;
 if(!data.customExercises.every(name=>typeof name==="string"&&name.trim().length>0&&name.length<=80))return false;
 if(!data.checkins.every(item=>isPlainObject(item)&&/^\\d{4}-\\d{2}-\\d{2}$/.test(item.date)&&Number.isInteger(item.week)&&item.week>=1&&item.week<=12&&Number.isFinite(item.weight)&&item.weight>=30&&item.weight<=300&&(item.waist===null||Number.isFinite(item.waist))))return false;
 if(!data.workouts.every(item=>isPlainObject(item)&&typeof item.exercise==="string"&&/^\\d{4}-\\d{2}-\\d{2}$/.test(item.date)&&Array.isArray(item.sets)&&item.sets.length>0&&item.sets.every(set=>isPlainObject(set)&&Number.isFinite(set.weight)&&set.weight>0&&Number.isInteger(set.reps)&&set.reps>=1&&set.reps<=100&&Number.isInteger(set.rir)&&set.rir>=0&&set.rir<=5)))return false;
 return Object.values(data.nutrition).every(day=>isPlainObject(day)&&["calories","protein","carbs","fat"].every(key=>Number.isFinite(day[key])&&day[key]>=0));
}
$("#export-backup").addEventListener("click",()=>{
 const backup={format:"WESTETHICS-backup",version:1,exportedAt:new Date().toISOString(),...state};
 const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="westethics-backup-"+todayKey()+".json";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
 $("#checkin-message").textContent="Backup downloaded. Keep it somewhere safe.";
});
$("#import-backup").addEventListener("change",event=>{
 const file=event.target.files?.[0];if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const data=JSON.parse(String(reader.result));
   if(!validateBackup(data))throw new Error("The file does not contain valid WESTETHICS backup data.");
   if(!confirm("Restore this backup? It will replace the data currently stored in this browser."))return;
   const previous=state;
   state={checks:data.checks,nutrition:data.nutrition,checkins:data.checkins,workouts:data.workouts,customExercises:data.customExercises};
   if(!saveState()){state=previous;throw new Error("The backup could not be saved to browser storage.");}
   renderChecks();renderNutrition();renderHistory();renderExerciseOptions();
   $("#checkin-message").textContent="Backup restored successfully.";
  }catch(error){$("#checkin-message").textContent=error.message||"Unable to read this backup file.";}
  finally{event.target.value="";}
 };
 reader.onerror=()=>{$("#checkin-message").textContent="Unable to read the selected file.";event.target.value="";};
 reader.readAsText(file);
});
$("#workout-date").value=todayKey();$("#workout-date").max=todayKey();
renderExerciseOptions();
renderChecks();renderNutrition();renderHistory();
