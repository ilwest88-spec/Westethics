const STORAGE_KEY = "westethics-app-v1";
const todayKey = () => new Date().toISOString().slice(0,10);
const defaultState = {checks:{},nutrition:{},checkins:[],workouts:[],customExercises:[]};
function loadState(){try{return {...defaultState,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")}}catch{return {...defaultState}}}
let state=loadState();
state.workouts ||= []; state.customExercises ||= [];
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
function signedWeightChange(change){if(Math.abs(change)<0.05)return {label:"0.0 kg",word:"No change",cls:"weight-neutral"};return change<0?{label:Math.abs(change).toFixed(1)+" kg",word:"Lost",cls:"weight-loss"}:{label:"+"+change.toFixed(1)+" kg",word:"Gained",cls:"weight-gain"};}
function sortedCheckins(){return [...state.checkins].sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a.id||0)-(b.id||0));}
function renderHistory(){
 const body=$("#history-body"),items=sortedCheckins();
 if(!items.length){body.innerHTML='<tr><td colspan="5" class="empty">No check-ins yet. Add your first entry above.</td></tr>';$("#previous-weight").textContent="—";$("#weekly-change").textContent="—";$("#weekly-change-note").textContent="Add another weigh-in to compare";$("#total-change").textContent="—";$("#total-change-note").textContent="Compared with first weigh-in";$("#current-weight").textContent="—";return;}
 const latest=items[items.length-1],previous=items.length>1?items[items.length-2]:null,first=items[0];
 $("#previous-weight").textContent=previous?previous.weight.toFixed(1)+" kg":"—";
 $("#current-weight").textContent=latest.weight.toFixed(1)+" kg";
 if(previous){const change= signedWeightChange(latest.weight-previous.weight);$("#weekly-change").textContent=change.label;$("#weekly-change").className=change.cls;$("#weekly-change-note").textContent=change.word+" since previous weigh-in";}else{$("#weekly-change").textContent="—";$("#weekly-change").className="";$("#weekly-change-note").textContent="Your next weigh-in gives the first comparison";}
 const total=signedWeightChange(latest.weight-first.weight);$("#total-change").textContent=total.label;$("#total-change").className=total.cls;$("#total-change-note").textContent=total.word+" since first weigh-in";
 body.innerHTML=[...items].reverse().map((item,reverseIndex)=>{const index=items.length-1-reverseIndex,prev=index>0?items[index-1]:null;const change=prev?signedWeightChange(item.weight-prev.weight):null;return '<tr><td>'+escapeHtml(item.date||"—")+'</td><td>Week '+item.week+'</td><td>'+item.weight.toFixed(1)+' kg</td><td class="'+(change?change.cls:"")+'">'+(change?change.word+" "+change.label:"Baseline")+'</td><td>'+(Number.isFinite(item.waist)?item.waist.toFixed(1)+" cm":"—")+'</td></tr>';}).join("");
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
$("#checkin-date").value=todayKey();
$("#progress-form").addEventListener("submit",event=>{event.preventDefault();const waistValue=$("#waist").value;const item={id:Date.now(),date:$("#checkin-date").value||todayKey(),week:Number($("#week").value),weight:Number($("#weight").value),waist:waistValue===""?null:Number(waistValue)};if(!Number.isFinite(item.weight)||item.weight<30||item.weight>300){$("#checkin-message").textContent="Enter a valid weight in kilograms.";return;}state.checkins.push(item);saveState();renderHistory();$("#checkin-message").textContent="Weekly weigh-in saved. Your weight change has been calculated.";$("#weight").value="";$("#waist").value="";$("#week").value=Math.min(12,item.week+1);$("#checkin-date").value=todayKey();});

// Exercise logging and evidence-informed double progression.
const EXERCISES = [
 ["Barbell bench press",6,10],["Dumbbell bench press",6,10],["Chest-supported row",8,12],["Incline dumbbell press",8,12],["Lat pulldown",10,12],["Lateral raise",12,15],["Triceps extension",10,15],["Biceps curl",10,15],
 ["Squat",6,10],["Leg press",6,10],["Romanian deadlift",8,10],["Split squat",8,10],["Leg curl",10,15],["Calf raise",12,15],
 ["Trap-bar deadlift",5,8],["Dumbbell shoulder press",8,10],["Seated cable row",10,12],["Goblet squat",10,12],["Chest fly",12,15],["Plank",20,60],["Dead bug",8,12]
];
let activeExercise = "";
function allExercises(){return [...EXERCISES.map(x=>x[0]),...state.customExercises].filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a.localeCompare(b));}
function rangeFor(name){return EXERCISES.find(x=>x[0]===name)?.slice(1)||[8,12];}
function previousSession(name){return [...state.workouts].filter(w=>w.exercise===name).sort((a,b)=>b.date.localeCompare(a.date))[0]||null;}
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
 const topCount=sets.filter(s=>s.reps>=max&&s.rir>=2).length;
 const load=sets[0].weight;
 return {title:`Repeat ${load} kg and build reps`,detail:`Last session: ${sets.map(s=>s.weight+" kg × "+s.reps+" (RIR "+s.rir+")").join(" · ")}. Aim for one more good rep on one or more sets while staying in the ${min}–${max} range. Keep the load steady for now.`,weight:load};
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
 const items=[...state.workouts].filter(w=>w.exercise===activeExercise).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 $("#workout-history-list").innerHTML=items.length?items.map(w=>'<div class="history-entry"><span><b>'+escapeHtml(w.date)+'</b><small>'+w.sets.map(s=>s.weight+' kg × '+s.reps+' · RIR '+s.rir).join(' / ')+'</small></span><span class="history-volume">'+w.sets.reduce((sum,s)=>sum+s.weight*s.reps,0).toLocaleString()+' kg</span></div>').join(""):'<p class="empty-history">No saved sessions for this exercise yet.</p>';
}
$("#exercise-select").addEventListener("change",()=>{activeExercise=$("#exercise-select").value;renderSetRows();renderRecommendation();renderWorkoutHistory();$("#workout-message").textContent="";});
$("#add-set").addEventListener("click",()=>{const sets=readCurrentSets();sets.push({weight:sets.at(-1)?.weight??"",reps:"",rir:2});renderSetRows(sets);});
$("#add-exercise").addEventListener("click",()=>{const field=$("#custom-exercise"),name=field.value.trim();if(!name)return;if(!allExercises().some(x=>x.toLowerCase()===name.toLowerCase()))state.customExercises.push(name);activeExercise=name;saveState();field.value="";renderExerciseOptions();$("#exercise-select").value=activeExercise;});
$("#save-workout").addEventListener("click",()=>{
 const sets=readCurrentSets();
 if(!sets.length||sets.some(s=>!Number.isFinite(s.weight)||s.weight<=0||!Number.isInteger(s.reps)||s.reps<1)){ $("#workout-message").textContent="Enter a valid weight and rep count for every set before saving.";return;}
 const date=$("#workout-date").value||todayKey();
 state.workouts.push({id:Date.now(),date,exercise:activeExercise,sets});
 saveState();renderRecommendation();renderWorkoutHistory();
 $("#workout-message").textContent="Session saved. Your next-session recommendation has been updated.";
});
$("#workout-date").value=todayKey();
renderExerciseOptions();
renderChecks();renderNutrition();renderHistory();
