const STORAGE_KEY = "westethics-app-v1";
const todayKey = () => {
 const now = new Date();
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
};
const defaultState = {checks:{},nutrition:{},foodLogs:{},checkins:[],workouts:[],customExercises:[],nutritionBaseline:null,nutritionAdjustment:{level:0,lastAdjustedDate:""},settings:{startWeight:93,waist:100,calories:2150,protein:190,carbs:200,fat:65}};
function loadState(){
 try{
  const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
  return {...defaultState,...saved,checks:saved.checks&&typeof saved.checks==="object"?saved.checks:{},nutrition:saved.nutrition&&typeof saved.nutrition==="object"?saved.nutrition:{},foodLogs:saved.foodLogs&&typeof saved.foodLogs==="object"?saved.foodLogs:{},checkins:Array.isArray(saved.checkins)?saved.checkins:[],workouts:Array.isArray(saved.workouts)?saved.workouts:[],customExercises:Array.isArray(saved.customExercises)?saved.customExercises:[],nutritionBaseline:saved.nutritionBaseline&&typeof saved.nutritionBaseline==="object"?saved.nutritionBaseline:null,nutritionAdjustment:saved.nutritionAdjustment&&typeof saved.nutritionAdjustment==="object"?saved.nutritionAdjustment:{...defaultState.nutritionAdjustment},settings:{...defaultState.settings,...(saved.settings&&typeof saved.settings==="object"?saved.settings:{})}};
 }catch{return {...defaultState};}
}
let state=loadState();
function saveState(){
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true;}
 catch(error){console.error("WESTETHICS storage error",error);return false;}
}
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
$("#today-date").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"});
function showTab(name){
 $$(".tab").forEach(button=>{
  const selected=button.dataset.tab===name;
  button.classList.toggle("active",selected);
  button.setAttribute("aria-selected",String(selected));
  button.tabIndex=selected?0:-1;
 });
 $$(".view").forEach(view=>view.classList.toggle("active",view.id===name));
}
$$(".tab").forEach((button,index,buttons)=>{
 button.addEventListener("click",()=>showTab(button.dataset.tab));
 button.addEventListener("keydown",event=>{
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
  event.preventDefault();
  const next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(index+(event.key==="ArrowRight"?1:-1)+buttons.length)%buttons.length;
  showTab(buttons[next].dataset.tab);buttons[next].focus();
 });
});
$(".tab.active").tabIndex=0;
$$(".tab:not(.active)").forEach(button=>button.tabIndex=-1);
function renderChecks(){const checks=state.checks[todayKey()]||{};$$("[data-check]").forEach(input=>input.checked=!!checks[input.dataset.check]);const count=Object.values(checks).filter(Boolean).length;$("#check-count").textContent=count+" / 5";}
$$("[data-check]").forEach(input=>input.addEventListener("change",()=>{state.checks[todayKey()]={...(state.checks[todayKey()]||{}),[input.dataset.check]:input.checked};if(saveState())renderChecks();else $("#check-count").textContent="NOT SAVED";}));
function ensureNutritionBaseline(){
 if(!state.nutritionBaseline){
  state.nutritionBaseline={calories:Number(state.settings.calories)||2150,protein:Number(state.settings.protein)||190,carbs:Number(state.settings.carbs)||200,fat:Number(state.settings.fat)||65};
  saveState();
 }
 if(!state.nutritionAdjustment)state.nutritionAdjustment={level:0,lastAdjustedDate:""};
}
ensureNutritionBaseline();
function targetsForAdjustment(level){
 const baseline=state.nutritionBaseline;
 const calories=Math.max(1500,baseline.calories-level*150);
 const fat=Math.max(50,baseline.fat-level*5);
 const protein=baseline.protein;
 const carbs=Math.max(100,Math.round((calories-protein*4-fat*9)/4));
 return {calories:Math.round(calories),protein,carbs,fat};
}
function assessWeeklyWeightTrend(){
 const items=sortedCheckins();
 if(items.length<3)return {adjusted:false,reason:"Keep the current targets while more weekly weigh-ins are collected."};
 const last=items.slice(-3);
 const changes=[(last[1].weight-last[0].weight)/last[0].weight*100,(last[2].weight-last[1].weight)/last[1].weight*100];
 const stalled=changes.every(change=>change>=-0.2);
 if(!stalled)return {adjusted:false,reason:"Weight is trending down. Current calories and macros stay unchanged."};
 const lastAdjusted=state.nutritionAdjustment.lastAdjustedDate;
 if(lastAdjusted){
  const days=(new Date(last[2].date+"T12:00:00")-new Date(lastAdjusted+"T12:00:00"))/86400000;
  if(days<14)return {adjusted:false,reason:"A calorie adjustment was made recently. Hold these targets for at least 14 days before reassessing."};
 }
 const nextLevel=(Number(state.nutritionAdjustment.level)||0)+1;
 const nextTargets=targetsForAdjustment(nextLevel);
 if(nextTargets.calories===Number(state.settings.calories))return {adjusted:false,reason:"The minimum calorie target has been reached. Do not reduce it further automatically."};
 state.nutritionAdjustment={level:nextLevel,lastAdjustedDate:last[2].date};
 Object.assign(state.settings,nextTargets);
 return {adjusted:true,reason:"Two consecutive weekly check-ins show a plateau or gain. Daily target reduced by approximately 150 kcal; protein is maintained."};
}
function renderSettings(){
 const s=state.settings||defaultState.settings;
 $("#dash-start-weight").innerHTML=Number(s.startWeight).toFixed(1)+' <small>kg</small>';
 $("#dash-waist").innerHTML=Number(s.waist).toFixed(1)+' <small>cm</small>';
 $("#dash-calories").textContent=Number(s.calories).toLocaleString();
 $("#dash-protein").innerHTML=Number(s.protein).toLocaleString()+' <small>g</small>';
 $("#macro-calories").textContent=Number(s.calories).toLocaleString();
 $("#macro-protein").textContent=Number(s.protein)+'g';$("#macro-carbs").textContent=Number(s.carbs)+'g';$("#macro-fat").textContent=Number(s.fat)+'g';
 renderMealPlanPortions();
}
const settingLimits={startWeight:[30,300,0.1],waist:[40,200,0.5],calories:[500,10000,1],protein:[0,1000,1],carbs:[0,1000,1],fat:[0,1000,1]};
function startInlineSettingEdit(display){
 if(display.querySelector("input"))return;
 const key=display.dataset.editSetting,[min,max,step]=settingLimits[key],old=state.settings[key];
 const input=document.createElement("input");input.type="number";input.inputMode="decimal";input.min=min;input.max=max;input.step=step;input.value=old;input.className="inline-setting-input";input.setAttribute("aria-label","Edit "+key);
 display.replaceChildren(input);input.focus();
 let finished=false;
 const finish=save=>{
  if(finished)return;finished=true;
  const value=Number(input.value);
  if(save&&input.value.trim()!==""&&Number.isFinite(value)&&value>=min&&value<=max){
   const previous={...state.settings};state.settings[key]=value;
   
   if(!saveState())state.settings=previous;
  }
  renderSettings();
  renderNutrition();
 };
 input.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();finish(true);}if(event.key==="Escape"){event.preventDefault();finish(false);}});
 input.addEventListener("blur",()=>finish(true));
}
function bindDashboardEditors(){
 // Bind directly to the displayed value as well as the surrounding tile.
 $$("#today .metric-card, #nutrition .macro-card").forEach(card=>{
  const display=card.querySelector("[data-edit-setting]");
  if(!display)return;
  card.classList.add("editable-metric");
  card.setAttribute("role","button");
  card.setAttribute("tabindex","0");
  card.setAttribute("aria-label","Edit "+display.dataset.editSetting);
  const edit=event=>{
   if(event.target.closest("input"))return;
   event.preventDefault();
   if(!display.querySelector("input"))startInlineSettingEdit(display);
  };
  display.addEventListener("click",edit);
  card.addEventListener("click",event=>{
   if(event.target.closest("[data-edit-setting],input"))return;
   edit(event);
  });
  card.addEventListener("keydown",event=>{
   if(event.target!==card)return;
   if(event.key==="Enter"||event.key===" "){event.preventDefault();if(!display.querySelector("input"))startInlineSettingEdit(display);}
  });
 });
}
bindDashboardEditors();

function todayFoodLog(){return Array.isArray(state.foodLogs[todayKey()])?state.foodLogs[todayKey()]:[];}
function renderNutrition(){
 const entries=todayFoodLog(),targets=state.settings;
 const totals=entries.reduce((sum,item)=>({calories:sum.calories+item.calories,protein:sum.protein+item.protein,carbs:sum.carbs+item.carbs,fat:sum.fat+item.fat}),{calories:0,protein:0,carbs:0,fat:0});
 const fmt=value=>Number(value.toFixed(1)).toLocaleString(undefined,{maximumFractionDigits:1});
 ["calories","protein","carbs","fat"].forEach(key=>{
  const target=Number(targets[key])||0,consumed=totals[key]||0,remaining=target-consumed;
  $("#total-"+key).textContent=fmt(consumed)+(key==="calories"?"":" g");
  $("#remaining-"+key).textContent=remaining>=0?fmt(remaining)+(key==="calories"?" kcal":" g")+" remaining":fmt(Math.abs(remaining))+(key==="calories"?" kcal":" g")+" over target";
 });
 $("#food-log-date").textContent=new Date().toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short"});
 $("#food-entry-count").textContent=entries.length+" ITEM"+(entries.length===1?"":"S");
 const list=$("#food-log-list");
 if(!entries.length){list.innerHTML='<p class="empty-history">Nothing logged yet. Add your first food above.</p>';return;}
 list.innerHTML=entries.map(item=>'<div class="food-log-item" data-food-id="'+item.id+'"><div class="food-log-name"><strong>'+escapeHtml(item.name)+'</strong><small>'+escapeHtml(item.amount)+'</small></div><div class="food-log-macros"><span>'+fmt(item.calories)+' kcal</span><span>P '+fmt(item.protein)+'g</span><span>C '+fmt(item.carbs)+'g</span><span>F '+fmt(item.fat)+'g</span></div><button type="button" class="food-delete secondary-btn" aria-label="Remove '+escapeHtml(item.name)+'">REMOVE</button></div>').join("");
}
let selectedFood=null;
function setFoodMessage(message){$("#nutrition-message").textContent=message;}
function macroPer100(product){
 const n=product.nutriments||{};
 const read=(...keys)=>{
  for(const key of keys){
   const value=n[key];
   if(value!==undefined&&value!==null&&value!==""&&Number.isFinite(Number(value)))return Number(value);
  }
  return null;
 };
 let calories=read("energy-kcal_100g","energy-kcal_value");
 if(calories===null){
  const kj=read("energy_100g","energy_value");
  if(kj!==null)calories=kj/4.184;
 }
 return {
  calories:calories,
  protein:read("proteins_100g","protein_100g"),
  carbs:read("carbohydrates_100g","carbohydrate_100g"),
  fat:read("fat_100g","fat_total_100g")
 };
}
function validFoodMacros(m){
 return ["calories","protein","carbs","fat"].every(key=>Number.isFinite(m[key])&&m[key]>=0);
}
function foodResultLabel(product){
 const brand=product.brands?escapeHtml(product.brands):"Brand not listed";
 const quantity=product.quantity?escapeHtml(product.quantity):"";
 return brand+(quantity?" · "+quantity:"");
}
async function searchFoodDatabase(){
 const query=$("#food-name").value.trim();
 if(query.length<2){setFoodMessage("Enter at least two letters to search the food database.");return;}
 const button=$("#food-search");
 button.disabled=true;button.textContent="SEARCHING…";selectedFood=null;
 $("#food-selected").textContent="";
 const results=$("#food-search-results");results.innerHTML="";
 setFoodMessage("Searching Open Food Facts…");
 try{
  const params=new URLSearchParams({
   search_terms:query,
   page:"1",
   page_size:"30",
   fields:"code,product_name,brands,quantity,nutriments"
  });
  // Open Food Facts v2 search does not support free-text search_terms.
  // Use its legacy full-text endpoint for keyword searches.
  params.set("json","1");
  const response=await fetch("https://world.openfoodfacts.org/cgi/search.pl?"+params.toString(),{
   method:"GET",
   headers:{"Accept":"application/json"}
  });
  if(!response.ok)throw new Error("Food database returned HTTP "+response.status);
  const data=await response.json();
  const products=(Array.isArray(data.products)?data.products:[])
   .filter(p=>p&&typeof p.product_name==="string"&&p.product_name.trim()&&validFoodMacros(macroPer100(p)))
   .sort((a,b)=>{
    const q=query.toLowerCase();
    const an=(a.product_name+" "+(a.brands||"")).toLowerCase();
    const bn=(b.product_name+" "+(b.brands||"")).toLowerCase();
    return Number(bn.startsWith(q))-Number(an.startsWith(q));
   })
   .slice(0,15);
  if(!products.length){
   setFoodMessage("No products with complete nutrition data were found. Try a shorter search, a brand name, or the product barcode.");
   return;
  }
  results._products=products;
  results.innerHTML=products.map((p,i)=>{
   const m=macroPer100(p);
   return '<button type="button" class="food-result" data-food-result="'+i+'"><strong>'+escapeHtml(p.product_name)+'</strong><small>'+foodResultLabel(p)+' · per 100 g: '+Math.round(m.calories)+' kcal · P '+m.protein.toFixed(1)+' g · C '+m.carbs.toFixed(1)+' g · F '+m.fat.toFixed(1)+' g</small></button>';
  }).join("");
  setFoodMessage("Found "+products.length+" foods with complete nutrition values. Select the exact product or closest match.");
 }catch(error){
  console.error("WESTETHICS food database error",error);
  setFoodMessage("The food database could not be reached. Check your connection and try again.");
 }finally{
  button.disabled=false;button.textContent="SEARCH FOOD DATABASE";
 }
}

function renderMealPlanPortions(){
 const baseline=state.nutritionBaseline||{carbs:200,fat:65};
 const carbRatio=Math.min(1,Number(state.settings.carbs)/Math.max(1,Number(baseline.carbs)));
 const fatRatio=Math.min(1,Number(state.settings.fat)/Math.max(1,Number(baseline.fat)));
 const ratioFor=key=>["banana","rice","potatoes","riceCakes"].includes(key)?carbRatio:key==="oliveOil"?fatRatio:1;
 const incrementFor=key=>key==="whey"?1:key==="almondMilk"?5:key==="oliveOil"?1:key==="riceCakes"?1:5;
 document.querySelectorAll(".meal-plan-panel [data-preset-food]").forEach(button=>{
  const key=button.dataset.presetFood;
  if(!button.dataset.baseGrams)button.dataset.baseGrams=button.dataset.presetGrams;
  const base=Number(button.dataset.baseGrams);
  if(!Number.isFinite(base))return;
  const increment=incrementFor(key);
  const grams=Math.max(increment,Math.round(base*ratioFor(key)/increment)*increment);
  button.dataset.presetGrams=String(grams);
  const li=button.closest("li");
  if(li){
   if(!li.dataset.baseLabel){
    const textNode=[...li.childNodes].find(node=>node.nodeType===Node.TEXT_NODE);
    li.dataset.baseLabel=textNode?textNode.textContent.trim():"";
   }
   let label=li.dataset.baseLabel;
   if(key==="banana")label=Math.max(1,Math.round(grams/120))+" banana ("+grams+" g)";
   else if(key==="eggs")label=Math.max(1,Math.round(grams/50))+" boiled eggs (about "+grams+" g edible portion)";
   else if(key==="riceCakes")label=Math.max(1,Math.round(grams/9))+" plain rice cakes (about "+grams+" g)";
   else label=label.replace(/^\d+(?:\.\d+)?\s*(?:g|ml)/i,grams+" "+(key==="almondMilk"?"ml":"g"));
   const textNode=[...li.childNodes].find(node=>node.nodeType===Node.TEXT_NODE);
   if(textNode)textNode.textContent=" "+label+" ";
  }
  const unit=key==="almondMilk"?"ML":"G";
  let amount=grams;
  if(key==="banana")amount=Math.max(1,Math.round(grams/120))+" BANANA"+(Math.round(grams/120)===1?"":"S");
  if(key==="eggs")amount=Math.max(1,Math.round(grams/50))+" EGGS";
  if(key==="riceCakes")amount=Math.max(1,Math.round(grams/9))+" CAKES";
  button.textContent="ADD "+amount+(typeof amount==="number"?" "+unit:"");
 });
 document.querySelectorAll(".meal-plan-panel .meal-note").forEach(note=>{
  if(!note.dataset.baseNote)note.dataset.baseNote=note.textContent;
  const match=note.dataset.baseNote.match(/Approx\.\s*(\d+)–(\d+)\s*kcal\s*·\s*(\d+)\s*g protein/i);
  if(match){
   const low=Math.round(Number(match[1])*(Number(state.settings.calories)/Math.max(1,Number((state.nutritionBaseline||{}).calories)||2150))/5)*5;
   const high=Math.round(Number(match[2])*(Number(state.settings.calories)/Math.max(1,Number((state.nutritionBaseline||{}).calories)||2150))/5)*5;
   const protein=Math.round(Number(match[3]));
   note.textContent="Approx. "+low+"–"+high+" kcal · "+protein+" g protein.";
  }
 });
 const footnote=document.querySelector(".meal-plan-footnote");
 if(footnote){
  const t=state.settings;
  footnote.textContent="Daily targets: "+Number(t.calories).toLocaleString()+" kcal, "+t.protein+" g protein, "+t.carbs+" g carbohydrates and "+t.fat+" g fat. Starting weight is kept as your original reference. Weekly weigh-ins control adjustments: carbohydrate and fat portions change only after a confirmed plateau or repeated gain; protein portions stay steady. Cooked weights are used for chicken, rice, beef and potatoes. Quick-add nutrition is estimated per ingredient and may differ by brand, cut and cooking method.";
 }
}
const mealPlanFoods={
 whey:{name:"Whey protein (estimate)",calories:400,protein:80,carbs:8,fat:6},
 almondMilk:{name:"Unsweetened almond milk (estimate)",calories:15,protein:0.5,carbs:0.3,fat:1.2},
 banana:{name:"Banana (estimate)",calories:89,protein:1.1,carbs:22.8,fat:0.3},
 chicken:{name:"Chicken breast, cooked (estimate)",calories:165,protein:31,carbs:0,fat:3.6},
 rice:{name:"Basmati rice, cooked (estimate)",calories:130,protein:2.7,carbs:28.2,fat:0.3},
 broccoli:{name:"Broccoli / mixed vegetables (estimate)",calories:35,protein:2.5,carbs:6.5,fat:0.4},
 oliveOil:{name:"Olive oil (estimate)",calories:884,protein:0,carbs:0,fat:100},
 eggs:{name:"Boiled eggs (estimate)",calories:155,protein:12.6,carbs:1.1,fat:10.6},
 riceCakes:{name:"Plain rice cakes (estimate)",calories:387,protein:8,carbs:81,fat:2.8},
 beef:{name:"Lean beef, cooked (estimate)",calories:217,protein:26,carbs:0,fat:12},
 potatoes:{name:"Potatoes, cooked (estimate)",calories:87,protein:1.9,carbs:20.1,fat:0.1},
 greenVeg:{name:"Green vegetables (estimate)",calories:35,protein:2.5,carbs:6.5,fat:0.4}
};
document.querySelector(".meal-plan-panel").addEventListener("click",event=>{
 const button=event.target.closest("[data-preset-food]");if(!button)return;
 const preset=mealPlanFoods[button.dataset.presetFood],grams=Number(button.dataset.presetGrams);
 if(!preset||!Number.isFinite(grams)||grams<=0)return;
 selectedFood={product_name:preset.name,nutriments:{"energy-kcal_100g":preset.calories,"proteins_100g":preset.protein,"carbohydrates_100g":preset.carbs,"fat_100g":preset.fat}};
 $("#food-name").value=preset.name;
 $("#food-amount").value=grams;
 $("#food-selected").textContent="Meal-plan item selected: "+preset.name+" · estimated nutrition per 100 g";
 setFoodMessage("Adding your planned portion to today's diary…");
 $("#food-form").requestSubmit();
 $("#food-entry-count").scrollIntoView({behavior:"smooth",block:"nearest"});
});

$("#food-search").addEventListener("click",searchFoodDatabase);
$("#food-name").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();searchFoodDatabase();}});
$("#food-search-results").addEventListener("click",event=>{
 const choice=event.target.closest("[data-food-result]");if(!choice)return;
 selectedFood=choice.parentElement._products[Number(choice.dataset.foodResult)];
 const macros=macroPer100(selectedFood);
 $("#food-name").value=selectedFood.product_name;
 $("#food-selected").textContent="Selected: "+selectedFood.product_name+" · nutrition per 100 g";
 $("#food-search-results").innerHTML="";
 setFoodMessage("Food selected. Enter the amount in grams and add it to today's diary.");
 $("#food-amount").focus();
});
$("#food-form").addEventListener("submit",event=>{
 event.preventDefault();
 const name=$("#food-name").value.trim(),amount=Number($("#food-amount").value);
 if(!selectedFood){setFoodMessage("Search the food database and select a matching food first.");return;}
 if(!name||!Number.isFinite(amount)||amount<=0||amount>10000){setFoodMessage("Enter a valid amount in grams (greater than 0 and no more than 10,000).");return;}
 const per100=macroPer100(selectedFood),factor=amount/100;
 const values={calories:Math.round(per100.calories*factor*10)/10,protein:Math.round(per100.protein*factor*10)/10,carbs:Math.round(per100.carbs*factor*10)/10,fat:Math.round(per100.fat*factor*10)/10};
 const key=todayKey(),previous=state.foodLogs[key]||[];
 state.foodLogs[key]=[...previous,{id:Date.now(),name,amount:amount+" g",...values,source:"Open Food Facts"}];
 if(!saveState()){state.foodLogs[key]=previous;setFoodMessage("Unable to save. Check browser storage settings.");return;}
 $("#food-form").reset();selectedFood=null;$("#food-selected").textContent="";$("#food-search-results").innerHTML="";
 renderNutrition();setFoodMessage("Food added. Calories and macros have been calculated from the selected food and quantity.");
});
$("#food-log-list").addEventListener("click",event=>{
 const button=event.target.closest(".food-delete");if(!button)return;
 const item=button.closest(".food-log-item"),id=Number(item.dataset.foodId),key=todayKey(),previous=state.foodLogs[key]||[];
 state.foodLogs[key]=previous.filter(entry=>entry.id!==id);
 if(!saveState()){state.foodLogs[key]=previous;$("#nutrition-message").textContent="Unable to remove this entry.";return;}
 renderNutrition();$("#nutrition-message").textContent="Food entry removed and totals recalculated.";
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

/* Weekly progress photos use IndexedDB so image files do not fill localStorage. */
const PHOTO_DB_NAME="westethics-progress-photos";
const PHOTO_STORE="weekly-photos";
function openPhotoDB(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(PHOTO_DB_NAME,1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(PHOTO_STORE))db.createObjectStore(PHOTO_STORE,{keyPath:"id"});};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error("Could not open photo storage"));
 });
}
function photoRequest(mode,operation){
 return openPhotoDB().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction(PHOTO_STORE,mode),store=tx.objectStore(PHOTO_STORE);
  let request;try{request=operation(store);}catch(error){db.close();reject(error);return;}
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error("Photo storage request failed"));
  tx.oncomplete=()=>db.close();tx.onerror=()=>reject(tx.error||new Error("Photo storage failed"));
 }));
}
function resizeProgressPhoto(file){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0,canvas.width,canvas.height);
   URL.revokeObjectURL(url);canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not process this image")),"image/jpeg",0.78);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("This image could not be opened."));};
  img.src=url;
 });
}
async function renderProgressPhotos(){
 const gallery=$("#progress-photo-gallery");if(!gallery)return;
 try{
  const items=await photoRequest("readonly",store=>store.getAll());
  items.sort((x,y)=>y.date.localeCompare(x.date)||(y.week-x.week));
  if(!items.length){gallery.innerHTML='<p class="empty-history">No progress photos saved yet.</p>';return;}
  gallery.innerHTML=items.map(item=>{const imageUrl=URL.createObjectURL(item.blob);return '<article class="progress-photo-card" data-photo-id="'+item.id+'"><img alt="Progress photo for week '+item.week+'" src="'+imageUrl+'"><div class="progress-photo-info"><strong>WEEK '+item.week+'</strong><span>'+escapeHtml(item.date)+'</span><button type="button" class="secondary-btn progress-photo-delete" data-photo-delete="'+item.id+'">DELETE PHOTO</button></div></article>';}).join("");
 }catch(error){console.error("Progress photo storage error",error);gallery.innerHTML='<p class="form-message">Unable to load progress photos in this browser.</p>';}
}
$("#progress-photo-form").addEventListener("submit",async event=>{
 event.preventDefault();
 const file=$("#progress-photo-file").files[0],week=Number($("#photo-week").value),date=$("#photo-date").value,message=$("#photo-message");
 if(!file||!file.type.startsWith("image/")){message.textContent="Choose a valid image file.";return;}
 if(!Number.isInteger(week)||week<1||week>12||!date||date>todayKey()){message.textContent="Enter a programme week from 1 to 12 and a valid date.";return;}
 const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;button.textContent="SAVING PHOTO…";message.textContent="Preparing your photo…";
 try{
  const blob=await resizeProgressPhoto(file),id=date+"-week-"+week+"-"+Date.now();
  await photoRequest("readwrite",store=>store.put({id,week,date,blob}));
  message.textContent="Week "+week+" progress photo saved.";
  $("#progress-photo-form").reset();$("#photo-week").value=Math.min(12,week+1);$("#photo-date").value=todayKey();
  await renderProgressPhotos();
 }catch(error){console.error("Progress photo save error",error);message.textContent="Could not save the photo. Check available browser storage and try again.";}
 finally{button.disabled=false;button.textContent="SAVE WEEKLY PHOTO";}
});
$("#progress-photo-gallery").addEventListener("click",async event=>{
 const button=event.target.closest("[data-photo-delete]");if(!button)return;
 try{await photoRequest("readwrite",store=>store.delete(button.dataset.photoDelete));await renderProgressPhotos();$("#photo-message").textContent="Progress photo deleted.";}
 catch(error){$("#photo-message").textContent="Unable to delete this photo.";}
});
renderProgressPhotos();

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
 const trendResult=assessWeeklyWeightTrend();
 const saved=saveState();renderHistory();renderSettings();renderNutrition();
 $("#checkin-message").textContent=saved?(existing>=0?"That date's weigh-in was updated. ": "Weekly weigh-in saved. ")+trendResult.reason:"Unable to save. Check browser storage settings.";
 if(saved){$("#weight").value="";$("#waist").value="";$("#week").value=Math.min(12,week+1);$("#checkin-date").value=todayKey();}
});

/* Independent timestamp-based workout and rest timers for each training day. */
const DAY_TIMER_STORAGE_KEY="westethics-day-timers-v1";
const DAY_TIMER_IDS=["monday","wednesday","friday"];
function freshDayTimer(){return {workoutElapsed:0,workoutStart:0,workoutIsPaused:false,workoutFinished:false,restEndAt:0,restLeft:120};}
function readDayTimers(){try{return JSON.parse(localStorage.getItem(DAY_TIMER_STORAGE_KEY)||"{}");}catch{return {};}}
const dayTimers=readDayTimers();
DAY_TIMER_IDS.forEach(day=>{dayTimers[day]={...freshDayTimer(),...(dayTimers[day]||{})};});
function persistDayTimers(){try{localStorage.setItem(DAY_TIMER_STORAGE_KEY,JSON.stringify(dayTimers));}catch(error){console.warn("Could not save day timers",error);}}
const timerFormat=n=>String(Math.floor(Math.max(0,n)/60)).padStart(2,"0")+":"+String(Math.max(0,n)%60).padStart(2,"0");
function dayElapsed(t){return Math.max(0,Number(t.workoutElapsed)||0)+(t.workoutStart&&!t.workoutIsPaused?Math.max(0,Math.floor((Date.now()-t.workoutStart)/1000)):0);}
function syncDayTimer(day){const t=dayTimers[day],root=document.querySelector('[data-day-timer="'+day+'"]');if(!root)return;root.querySelector(".day-session-elapsed").textContent=timerFormat(dayElapsed(t));const status=root.querySelector(".day-session-status"),start=root.querySelector(".day-session-start"),pause=root.querySelector(".day-session-pause"),finish=root.querySelector(".day-session-finish");if(t.workoutFinished){status.textContent="COMPLETED";start.disabled=false;pause.disabled=true;finish.disabled=true;pause.textContent="PAUSE";}else if(t.workoutStart&&!t.workoutIsPaused){status.textContent="IN PROGRESS";start.disabled=true;pause.disabled=false;finish.disabled=false;pause.textContent="PAUSE";}else if(t.workoutIsPaused){status.textContent="PAUSED";start.disabled=true;pause.disabled=false;finish.disabled=false;pause.textContent="RESUME";}else{status.textContent="NOT STARTED";start.disabled=false;pause.disabled=true;finish.disabled=true;pause.textContent="PAUSE";}const countdown=root.querySelector(".day-rest-countdown");if(t.restEndAt){t.restLeft=Math.max(0,Math.ceil((t.restEndAt-Date.now())/1000));if(t.restLeft===0){t.restEndAt=0;countdown.classList.add("timer-complete");persistDayTimers();if(navigator.vibrate)navigator.vibrate([150,80,150]);}}countdown.textContent=timerFormat(t.restLeft);if(!t.restEndAt)countdown.classList.toggle("timer-complete",t.restLeft===0);}
function updateAllDayTimers(){DAY_TIMER_IDS.forEach(syncDayTimer);}
DAY_TIMER_IDS.forEach(day=>{const root=document.querySelector('[data-day-timer="'+day+'"]'),t=dayTimers[day];if(!root)return;root.querySelector(".day-session-start").addEventListener("click",()=>{if(t.workoutFinished){t.workoutElapsed=0;t.workoutFinished=false;}if(t.workoutStart&&!t.workoutIsPaused)return;t.workoutStart=Date.now();t.workoutIsPaused=false;persistDayTimers();syncDayTimer(day);});root.querySelector(".day-session-pause").addEventListener("click",()=>{if(t.workoutIsPaused){t.workoutStart=Date.now();t.workoutIsPaused=false;}else if(t.workoutStart){t.workoutElapsed=dayElapsed(t);t.workoutStart=0;t.workoutIsPaused=true;}persistDayTimers();syncDayTimer(day);});root.querySelector(".day-session-finish").addEventListener("click",()=>{if(t.workoutStart&&!t.workoutIsPaused)t.workoutElapsed=dayElapsed(t);t.workoutStart=0;t.workoutIsPaused=false;t.workoutFinished=true;persistDayTimers();syncDayTimer(day);});root.querySelectorAll(".day-rest-start").forEach(button=>button.addEventListener("click",()=>{t.restLeft=Math.max(1,Math.floor(Number(button.dataset.seconds)||60));t.restEndAt=Date.now()+t.restLeft*1000;persistDayTimers();syncDayTimer(day);}));root.querySelector(".day-rest-stop").addEventListener("click",()=>{t.restEndAt=0;t.restLeft=0;persistDayTimers();syncDayTimer(day);});});
persistDayTimers();updateAllDayTimers();
let dayTimerTick=setInterval(updateAllDayTimers,250);
function resumeDayTimers(){updateAllDayTimers();if(!dayTimerTick)dayTimerTick=setInterval(updateAllDayTimers,250);}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)resumeDayTimers();else{clearInterval(dayTimerTick);dayTimerTick=null;}});
window.addEventListener("pageshow",resumeDayTimers);window.addEventListener("focus",resumeDayTimers);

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
 const load=sets[0].weight;
 return {title:sameLoad?`Repeat ${load} kg and build reps`:"Keep your current set-by-set loads",detail:`Last session: ${sets.map(s=>s.weight+" kg × "+s.reps+" (RIR "+s.rir+")").join(" · ")}. Aim to add a controlled rep where possible while staying in the ${min}–${max} range. Keep each set at its current load for now.`,weight:sameLoad?load:null};
}
function exerciseMarkup(name){
 const prev=previousSession(name),rec=recommendation(name),[min,max]=rangeFor(name);
 const sets=prev?prev.sets.map(s=>({weight:s.weight,reps:s.reps,rir:s.rir})):Array.from({length:3},()=>({weight:rec.weight??"",reps:"",rir:2}));
 const rows=sets.map((s,i)=>'<tr><td>'+(i+1)+'</td><td><input class="inline-weight" type="number" min="0" step="0.5" value="'+(s.weight??"")+'" placeholder="kg" aria-label="'+escapeHtml(name)+' set '+(i+1)+' weight in kilograms"></td><td><input class="inline-reps" type="number" min="1" max="100" step="1" value="'+(s.reps??"")+'" placeholder="'+min+'–'+max+'" aria-label="'+escapeHtml(name)+' set '+(i+1)+' reps"></td><td><select class="inline-rir" aria-label="'+escapeHtml(name)+' set '+(i+1)+' RIR">'+[0,1,2,3,4,5].map(v=>'<option value="'+v+'" '+(Number(s.rir??2)===v?"selected":"")+'>'+v+'</option>').join("")+'</select></td><td><button class="inline-remove-set" type="button" aria-label="Remove set">×</button></td></tr>').join("");
 const history=[...state.workouts].filter(w=>w.exercise===name).sort((a,b)=>b.date.localeCompare(a.date)||(b.id||0)-(a.id||0)).slice(0,3);
 return '<div class="exercise-log" data-exercise="'+escapeHtml(name)+'"><div class="exercise-log-head"><div><strong>Log this exercise</strong><small>'+escapeHtml(rec.title)+' · '+escapeHtml(rec.detail)+'</small></div><button type="button" class="inline-toggle secondary-btn">HIDE LOG</button></div><label class="inline-date-label">Session date<input class="inline-date" type="date" value="'+todayKey()+'" max="'+todayKey()+'"></label><div class="set-table-wrap"><table class="set-table"><thead><tr><th>SET</th><th>WEIGHT (KG)</th><th>REPS</th><th>RIR</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="inline-log-actions"><button type="button" class="inline-add-set secondary-btn">+ ADD SET</button><button type="button" class="inline-save primary-btn">SAVE '+escapeHtml(name.toUpperCase())+'</button></div><p class="inline-message form-message" role="status"></p><div class="inline-history"><b>Recent sessions</b>'+(history.length?history.map(w=>'<small>'+escapeHtml(w.date)+' · '+w.sets.map(s=>s.weight+' kg × '+s.reps+' · RIR '+s.rir).join(' / ')+'</small>').join(""):'<small>No sessions saved yet.</small>')+'</div></div>';
}
function attachInlineExerciseLogs(){
 $$("#training .workout li").forEach(li=>{
  if(li.querySelector(".exercise-log-host"))return;
  const firstText=[...li.childNodes].find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent.trim());
  const name=(firstText?.textContent||"").trim().replace(/\s+/g," ");
  if(!name)return;
  li.dataset.exercise=name;
  const trigger=document.createElement("button");
  trigger.type="button";trigger.className="exercise-name-trigger";trigger.textContent=name;
  trigger.setAttribute("aria-label","Tap to log sets for "+name);
  const host=document.createElement("div");host.className="exercise-log-host";host.hidden=true;host.innerHTML=exerciseMarkup(name);
  if(firstText)firstText.replaceWith(trigger);else li.prepend(trigger);
  li.append(host);
  trigger.addEventListener("click",()=>{host.hidden=!host.hidden;if(!host.hidden){const first=host.querySelector(".inline-weight");if(first)first.focus();}});
 });
}
function refreshInlineLog(name){
 const li=$$('#training .workout li').find(item=>item.dataset.exercise===name);
 if(!li)return;
 const host=li.querySelector(".exercise-log-host"),wasOpen=!host.hidden;
 host.innerHTML=exerciseMarkup(name);host.hidden=!wasOpen;
}
$("#training").addEventListener("click",event=>{
 const li=event.target.closest(".workout li");if(!li)return;
 const name=li.dataset.exercise,host=li.querySelector(".exercise-log-host");
 if(event.target.closest(".inline-toggle")){
  host.hidden=!host.hidden;return;
 }
 if(event.target.closest(".inline-add-set")){
  const body=host.querySelector("tbody"),last=body.lastElementChild;
  const weight=last?.querySelector(".inline-weight")?.value||"";
  const row=document.createElement("tr"),n=body.children.length+1;
  row.innerHTML='<td>'+n+'</td><td><input class="inline-weight" type="number" min="0" step="0.5" value="'+weight+'" placeholder="kg"></td><td><input class="inline-reps" type="number" min="1" max="100" placeholder="reps"></td><td><select class="inline-rir">'+[0,1,2,3,4,5].map(v=>'<option value="'+v+'" '+(v===2?"selected":"")+'>'+v+'</option>').join("")+'</select></td><td><button class="inline-remove-set" type="button" aria-label="Remove set">×</button></td>';
  body.append(row);return;
 }
 if(event.target.closest(".inline-remove-set")){
  const body=host.querySelector("tbody");if(body.children.length>1)event.target.closest("tr").remove();
  [...body.rows].forEach((row,i)=>row.cells[0].textContent=i+1);return;
 }
 if(event.target.closest(".inline-save")){
  const date=host.querySelector(".inline-date").value;
  const sets=[...host.querySelectorAll("tbody tr")].map(row=>({weight:Number(row.querySelector(".inline-weight").value),reps:Number(row.querySelector(".inline-reps").value),rir:Number(row.querySelector(".inline-rir").value)}));
  const message=host.querySelector(".inline-message");
  if(!date||date>todayKey()){message.textContent="Choose a valid session date that is not in the future.";return;}
  if(!sets.length||sets.some(s=>!Number.isFinite(s.weight)||s.weight<=0||!Number.isInteger(s.reps)||s.reps<1||s.reps>100||!Number.isInteger(s.rir)||s.rir<0||s.rir>5)){message.textContent="Enter a valid weight, reps (1–100) and RIR (0–5) for every set.";return;}
  state.workouts.push({id:Date.now(),date,exercise:name,sets});
  if(saveState()){refreshInlineLog(name);const refreshed=li.querySelector(".inline-message");refreshed.textContent="Saved. Your next-session recommendation is updated."; }else message.textContent="Unable to save. Check browser storage settings.";
 }
});
$("#training").addEventListener("keydown",event=>{
 const trigger=event.target.closest(".exercise-name-trigger");
 if(trigger&&(event.key==="Enter"||event.key===" ")){event.preventDefault();trigger.click();}
});
$("#add-exercise").addEventListener("click",()=>{
 const field=$("#custom-exercise"),name=field.value.trim();if(!name)return;
 if(!allExercises().some(x=>x.toLowerCase()===name.toLowerCase()))state.customExercises.push(name);
 if(!saveState())return;
 const card=document.createElement("article");card.className="panel workout";
 card.innerHTML='<div class="workout-top"><span class="day">CUSTOM EXERCISE</span><span class="gold-tag">PERSONALISED</span></div><h3>'+escapeHtml(name)+'</h3><ul><li>'+escapeHtml(name)+' <b>Custom sets</b></li></ul>';
 $("#training .training-grid").append(card);attachInlineExerciseLogs();field.value="";
});
attachInlineExerciseLogs();
function isPlainObject(value){return value!==null&&typeof value==="object"&&!Array.isArray(value);}
function validateBackup(data){
 if(!isPlainObject(data)||!isPlainObject(data.checks)||!isPlainObject(data.nutrition)||!Array.isArray(data.checkins)||!Array.isArray(data.workouts)||!Array.isArray(data.customExercises))return false;
 if(!data.customExercises.every(name=>typeof name==="string"&&name.trim().length>0&&name.length<=80))return false;
 if(!data.checkins.every(item=>isPlainObject(item)&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)&&Number.isInteger(item.week)&&item.week>=1&&item.week<=12&&Number.isFinite(item.weight)&&item.weight>=30&&item.weight<=300&&(item.waist===null||Number.isFinite(item.waist))))return false;
 if(!data.workouts.every(item=>isPlainObject(item)&&typeof item.exercise==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)&&Array.isArray(item.sets)&&item.sets.length>0&&item.sets.every(set=>isPlainObject(set)&&Number.isFinite(set.weight)&&set.weight>0&&Number.isInteger(set.reps)&&set.reps>=1&&set.reps<=100&&Number.isInteger(set.rir)&&set.rir>=0&&set.rir<=5)))return false;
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
   state={checks:data.checks,nutrition:data.nutrition,checkins:data.checkins,workouts:data.workouts,customExercises:data.customExercises,foodLogs:data.foodLogs&&typeof data.foodLogs==="object"?data.foodLogs:{},nutritionBaseline:data.nutritionBaseline&&typeof data.nutritionBaseline==="object"?data.nutritionBaseline:null,nutritionAdjustment:data.nutritionAdjustment&&typeof data.nutritionAdjustment==="object"?data.nutritionAdjustment:{level:0,lastAdjustedDate:""},settings:data.settings&&typeof data.settings==="object"?data.settings:defaultState.settings};ensureNutritionBaseline();
   if(!saveState()){state=previous;throw new Error("The backup could not be saved to browser storage.");}
   renderChecks();renderNutrition();renderHistory();renderSettings();
   $("#checkin-message").textContent="Backup restored successfully.";
  }catch(error){$("#checkin-message").textContent=error.message||"Unable to read this backup file.";}
  finally{event.target.value="";}
 };
 reader.onerror=()=>{$("#checkin-message").textContent="Unable to read the selected file.";event.target.value="";};
 reader.readAsText(file);
});
renderChecks();renderNutrition();renderHistory();renderSettings();
