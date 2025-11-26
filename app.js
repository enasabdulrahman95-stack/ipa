// IBA EcoSmart app.js - offline interactive calculator (English)
const devicesDB = {
  "Televisions":[{"model":"LED TV 32\"", "w":40},{"model":"LED TV 43\"", "w":70},{"model":"LED TV 55\"", "w":110},{"model":"Smart TV 65\"", "w":150},{"model":"OLED 55\"", "w":120},{"model":"OLED 65\"", "w":180}],
  "Microwaves":[{"model":"Microwave 700W", "w":700},{"model":"Microwave 900W", "w":900},{"model":"Microwave 1200W", "w":1200},{"model":"Microwave 1500W", "w":1500}],
  "Refrigerators":[{"model":"Mini Bar 70L", "w":50},{"model":"Single Door 150L", "w":120},{"model":"Double Door 300L", "w":180},{"model":"Inverter 300L", "w":140},{"model":"Side-by-Side 600L", "w":250}],
  "Computers":[{"model":"Laptop (Idle)", "w":15},{"model":"Laptop (Active)", "w":45},{"model":"Desktop (Office)", "w":150},{"model":"Desktop (Gaming)", "w":400}],
  "Air Conditioners":[{"model":"Window AC 1200W","w":1200},{"model":"Split AC 1800W","w":1800},{"model":"Inverter AC 1500W","w":1500}],
  "Washing Machines":[{"model":"Washing Machine (Front load)", "w":500},{"model":"Washing Machine (Top load)", "w":700}],
  "EV Chargers":[{"model":"Home Charger 3.3kW", "w":3300},{"model":"Home Charger 7kW", "w":7000},{"model":"Fast Charger 11kW", "w":11000}],
  "Lighting":[{"model":"LED Bulb 10W", "w":10},{"model":"CFL Bulb 14W", "w":14},{"model":"Incandescent 60W", "w":60}],
  "Other":[{"model":"Microwave Oven (commercial) 2000W", "w":2000},{"model":"Electric Oven 2400W", "w":2400},{"model":"Dishwasher 1800W", "w":1800},{"model":"Clothes Dryer 3000W", "w":3000}]
};

const savingsOptions = [
  {id:"led_switch", label:"Switch to LED lighting (approx. 40% saving on lighting)", affected:["Lighting"], percent:40},
  {id:"window_insulation", label:"Install window thermal curtains/insulation (10% saving on AC)", affected:["Air Conditioners"], percent:10},
  {id:"clean_ac_filter", label:"Clean AC filters monthly (8% saving on AC)", affected:["Air Conditioners"], percent:8},
  {id:"ev_night", label:"Charge EV at night (moves 50% EV usage to cheaper hours -> effective 12% bill reduction)", affected:["EV Chargers"], percent:12},
  {id:"smart_plug", label:"Use smart plugs & scheduling (5% saving overall)", affected:[], percent:5},
  {id:"unplug_standby", label:"Unplug chargers and devices on standby (3% saving overall)", affected:[], percent:3},
  {id:"fridge_upgrade", label:"Use high-efficiency refrigerator (10% saving on refrigerator)", affected:["Refrigerators"], percent:10}
];

// progressive tariff brackets (JOD per kWh)
const tariff = [
  {limit:300, rate:0.050},{limit:600, rate:0.100},{limit:Infinity, rate:0.200}
];

// DOM elements
const categorySel = document.getElementById("device-category");
const modelSel = document.getElementById("device-model");
const qtyInput = document.getElementById("device-qty");
const hoursInput = document.getElementById("device-hours");
const addBtn = document.getElementById("add-device");
const tableBody = document.querySelector("#devices-table tbody");
const savingsDiv = document.getElementById("savings-options");
const totalKwhSpan = document.getElementById("total-kwh");
const totalCostSpan = document.getElementById("total-cost");
const costAfterSpan = document.getElementById("cost-after");
const savingAmountSpan = document.getElementById("saving-amount");
const savingPercentSpan = document.getElementById("saving-percent");
const exportCsvBtn = document.getElementById("export-csv");

let devicesList = [];

function initCategories(){
  const cats = Object.keys(devicesDB);
  categorySel.innerHTML = "";
  cats.forEach(cat=>{
    const opt = document.createElement("option");
    opt.value = cat; opt.textContent = cat;
    categorySel.appendChild(opt);
  });
  populateModels();
}
function populateModels(){
  const cat = categorySel.value;
  modelSel.innerHTML = "";
  devicesDB[cat].forEach(d=>{
    const opt = document.createElement("option");
    opt.value = d.model + "||" + d.w;
    opt.textContent = d.model + " — " + d.w + " W";
    modelSel.appendChild(opt);
  });
}
function addDevice(){
  const cat = categorySel.value;
  const [model, wStr] = modelSel.value.split("||");
  const w = Number(wStr);
  const qty = Math.max(1, Number(qtyInput.value) || 1);
  const hours = Math.max(0, Number(hoursInput.value) || 0);
  const monthly_kwh = (w * qty * hours * 30) / 1000;
  const row = {category:cat, model, w, qty, hours, monthly_kwh};
  devicesList.push(row);
  renderTable(); computeResults();
}
function renderTable(){
  tableBody.innerHTML = "";
  devicesList.forEach((r, i)=>{
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${r.category}</td><td>${r.model}</td><td>${r.w}</td><td>${r.qty}</td><td>${r.hours}</td><td>${r.monthly_kwh.toFixed(2)}</td><td><button data-i="${i}" class="remove-row">Remove</button></td>`;
    tableBody.appendChild(tr);
  });
  document.querySelectorAll(".remove-row").forEach(b=>{
    b.onclick = ()=>{
      const i = Number(b.getAttribute("data-i"));
      devicesList.splice(i,1); renderTable(); computeResults();
    };
  });
}
function initSavings(){
  savingsDiv.innerHTML = "";
  savingsOptions.forEach(opt=>{
    const id = opt.id;
    const div = document.createElement("div");
    div.innerHTML = `<label><input type="checkbox" id="${id}"> ${opt.label}</label>`;
    savingsDiv.appendChild(div);
    document.getElementById(id).addEventListener("change", computeResults);
  });
}
function computeBillFromKwh(kwh){
  let remaining = kwh, cost=0, start=0;
  for(let i=0;i<tariff.length;i++){
    const bracket=tariff[i];
    const avail=Math.min(bracket.limit-start, remaining);
    if(avail>0){cost+=avail*bracket.rate;remaining-=avail;start=bracket.limit;}
    if(remaining<=0) break;
  } return cost;
}
function computeResults(){
  devicesList=devicesList.map(r=>{r.monthly_kwh=(r.w*r.qty*r.hours*30)/1000;return r;});
  const totalKwh = devicesList.reduce((s,r)=>s+r.monthly_kwh,0);
  const baseCost = computeBillFromKwh(totalKwh);
  let effectiveKwh = totalKwh;
  savingsOptions.forEach(opt=>{
    const cb=document.getElementById(opt.id);
    if(!cb) return;
    if(cb.checked){
      if(opt.affected.length===0){effectiveKwh*=1-opt.percent/100;}
      else{let reduction=0;devicesList.forEach(r=>{if(opt.affected.includes(r.category)) reduction+=r.monthly_kwh*(opt.percent/100);}); effectiveKwh-=reduction;}
    }
  });
  if(effectiveKwh<0) effectiveKwh=0;
  const afterCost=computeBillFromKwh(effectiveKwh);
  const savingAmount=Math.max(0, baseCost-afterCost);
  const savingPercent=baseCost>0 ? savingAmount/baseCost*100 :0;
  totalKwhSpan.textContent=totalKwh.toFixed(2);
  totalCostSpan.textContent=baseCost.toFixed(3);
  costAfterSpan.textContent=afterCost.toFixed(3);
  savingAmountSpan.textContent=savingAmount.toFixed(3);
  savingPercentSpan.textContent=savingPercent.toFixed(1);
}
function exportCSV(){
  let csv="Category,Model,Watt,Qty,Hours/Day,Monthly_kWh\n";
  devicesList.forEach(r=>{csv+=`${r.category},"${r.model}",${r.w},${r.qty},${r.hours},${r.monthly_kwh.toFixed(2)}\n`;});
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="IBA_EcoSmart_Devices.csv";document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},100);
}
initCategories();categorySel.addEventListener("change", populateModels);addBtn.addEventListener("click", addDevice);initSavings();exportCsvBtn.addEventListener("click", exportCSV);computeResults();
