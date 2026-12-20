'use strict';
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const icon = name => '<svg aria-hidden="true"><use href="icons.svg#ic-'+name+'"/></svg>';
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cash = (x, digits=2, unit='S$') => x == null ? '—' : (+x<0?'−':'') + unit + Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const date = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const content = $('#content'), small = matchMedia('(max-width:840px)');
let inputs, current, presets, page='order', window13=false, selected, stress=1, epoch=0, timer, serial=0;
const key = i => JSON.stringify(i);
const cache = new Map(), pending = new Map();
const setup = fetch('./examples.json').then(r=>r.json());
const worker = new Worker('./worker.js');
const runtime = new Promise((resolve,reject)=>{
  const fail=()=>{
    const e=Error('The calculation engine could not load. Reload this page to retry.');
    reject(e);
    for(const job of pending.values()) job.reject(e);
    pending.clear();
  };
  worker.onerror=fail;
  worker.onmessage=({data})=>{
    if(data.ready) return resolve();
    if(data.failed) return fail();
    const job=pending.get(data.id);
    if(!job)return;
    pending.delete(data.id);
    if(data.error) job.reject(Error(data.error));
    else job.resolve(data.value);
  };
});
runtime.catch(err=>notice(err.message,9000));
async function run(task,i,extra={}){
  await runtime;
  const id=++serial;
  return new Promise((resolve,reject)=>{
    pending.set(id,{resolve,reject});
    worker.postMessage({id,task,inputs:i,...extra});
  });
}
async function forecast(i){
  if(cache.has(key(i)))return cache.get(key(i));
  const item=await run('forecast',i);
  if(cache.size>=48)cache.delete([...cache.keys()][11]);
  cache.set(key(i),item);
  return item;
}
function notice(message,ttl=0){
  clearTimeout(timer);
  const toast=$('#toast');
  toast.hidden=!message;
  toast.textContent=message;
  if(ttl)timer=setTimeout(()=>toast.hidden=true,ttl);
}
function busy(on){
  content.setAttribute('aria-busy',String(on));
  $('#export').disabled=on || !current;
  if(!on)notice('');
}
function warn(e){
  const alert=$('#alert');
  alert.innerHTML=esc(e.message)+' <button id="restore">Restore Example</button>';
  alert.hidden=false;
  $('#restore').onclick=reset;
  busy(false);
}
function sidebar(open){
  document.body.classList.toggle('closed',!small.matches&&!open);
  document.body.classList.toggle('drawer',small.matches&&open);
  $('#shade').hidden=!small.matches||!open;
  window.dispatchEvent(new Event('resize'));
}
$('#close').onclick=$('#shade').onclick=()=>sidebar(false);
$('#open').onclick=()=>sidebar(true);
small.addEventListener('change',()=>sidebar(!small.matches));
function menu(open){
  $('.menu').hidden=!open;
  $('#export').setAttribute('aria-expanded',String(open));
}
$('#export').onclick=()=>menu($('.menu').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('#downloads'))menu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){menu(false);if(small.matches)sidebar(false)}
});
for(const action of all('[data-file]'))action.onclick=async()=>{
  const type=action.dataset.file;
  menu(false);
  notice('Preparing '+type.toUpperCase()+'…');
  try{
    const base64=await run(type,current.inputs);
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([bytes],{type:'application/'+type}));
    link.download=type==='pdf'?'Float-Memo.pdf':'Float-Reports.zip';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    notice('');
  }catch(e){notice(e.message,7000)}
};

const groups=[
  ['key','',[
    ['limit','Credit Limit (S$)',25000,2,0,1e13],['fx','Exchange Rate (SGD per USD)',.0025,4,.0001,100]]],
  ['Order Details','package',[
    ['purchase','Supplier Cost (US$)',10000,2,.01],['revenue','Customer Revenue (S$)',10000,2,.01],
    ['supplier_day','Pay Supplier on Day',1,0,1,365],['customer_day','Customer Due on Day',1,0,2,730],
    ['deposit','Upfront Deposit (S$)',1000]]],
  ['Cash & Reserve','wallet',[
    ['cash','Opening Cash (S$)',10000],['restricted','Restricted Cash (S$)',10000],['reserve','Minimum Reserve (S$)',10000]]],
  ['Financing Terms','landmark',[
    ['revolver_apr','Revolver APR (%)',.25,2,0,100],['trade_apr','Trade Loan APR (%)',.25,2,0,100],
    ['fee','Trade Fee (%)',.05,2,0,100],['advance','Advance Cap (%)',5,2,0,100],['tenor','Trade Tenor (days)',1,0,1,365]]]
];
const details=(title,symbol,html)=>'<details><summary>'+icon(symbol)+title+icon('chevron-down')+'</summary><div class="inside">'+html+'</div></details>';
const fields=groups.flatMap(g=>g[2]);
for(const [title,symbol,items] of groups){
  const html=items.map(([name,label,step,digits=2,min=0,max=1e10])=>
    '<div class="field"><label for="'+name+'">'+label+'</label><div class="number">'+
    '<input id="'+name+'" type="number" required min="'+min+'" max="'+max+'" step="'+(10**-digits).toFixed(digits)+'" inputmode="decimal">'+
    [-1,1].map(sign=>'<button class="nudge" data-inc="'+(sign*step)+'" aria-label="'+(sign<0?'Decrease ':'Increase ')+label+'">'+icon(sign<0?'minus':'plus')+'</button>').join('')+'</div></div>').join('');
  if(symbol)$('#details').insertAdjacentHTML('beforeend',details(title,symbol,html));
  else $('#assumptions').innerHTML=html;
}
for(const [name,label,step,digits=2] of fields){
  const field=$('#'+name);
  field.onchange=()=>{
    if(!field.checkValidity()){field.reportValidity();return}
    load({...inputs,[name]:Number(field.value)});
  };
  field.onkeydown=e=>{if(e.key==='Enter')field.blur()};
  for(const b of field.parentElement.querySelectorAll('button')){
    b.onclick=()=>{
      const v=Number(field.value)+Number(b.dataset.inc);
      field.value=Math.min(Number(field.max),Math.max(Number(field.min),v)).toFixed(digits);
      field.onchange();
    };
  }
}
function slider(n){
  $('#delay').value=n;$('#delay-value').value=n;
  $('#delay').style.setProperty('--val',(100*n/120)+'%');
}
$('#delay').oninput=e=>slider(e.target.value);
$('#delay').onchange=e=>load({...inputs,delay:+e.target.value});
function fill(i){
  const idx=presets.findIndex(p=>key(i)===key(p));
  $('#preset').selectedIndex=idx<0?5:idx;
  for(const b of all('[data-scope]'))b.setAttribute('aria-pressed',String(i.scope===b.dataset.scope));
  for(const [name,,step,digits=2] of fields)$('#'+name).value=i[name].toFixed(digits);
  slider(i.delay);
}
function reset(){page='order';window13=false;stress=1;load(presets[0]);if(small.matches)sidebar(false)}
$('#reset').onclick=reset;
$('#preset').onchange=e=>load(presets[e.target.selectedIndex]);
for(const b of all('[data-scope]'))b.onclick=()=>load({...inputs,scope:b.dataset.scope});
for(const b of all('nav button'))b.onclick=()=>{
  if(!inputs)return;
  page=b.dataset.page;load(inputs);
};
function clearPlots(){
  if(window.Plotly)for(const node of all('.js-plotly-plot'))Plotly.purge(node);
}
async function load(i){
  const id=++epoch;
  inputs=i; fill(i); menu(false);
  for(const b of all('nav button'))b.setAttribute('aria-pressed',String(b.dataset.page===page));
  $('#alert').hidden=true;
  busy(true);
  const waiting=setTimeout(()=>{if(id===epoch)notice('Calculating the funding plan…')},180);
  try{
    const a=await forecast(i);
    if(id!==epoch)return;
    if(!current || key(current.inputs)!==key(i))selected=null;
    current=a;
    clearPlots();
    if(page==='calendar')calendar(a);
    else if(page==='scenarios')await scenarios(a,id);
    else overview(a);
    if(id===epoch)busy(false);
  }catch(e){
    if(id!==epoch)return;
    current=null;clearPlots();content.innerHTML='';warn(e);
  }finally{clearTimeout(waiting)}
}
const badge=(ok,bad='Funding Gap')=>'<span class="state '+(ok?'pass':'fail')+'">'+icon(ok?'check':'circle-help')+(ok?'Fundable':bad)+'</span>';
const heading=(title,copy,tag='')=>'<div class="heading"><div><h1>'+title+'</h1>'+tag+'</div><p>'+copy+'</p></div>';
const table=(headers,rows,mark=false)=>'<div class="grid-scroll"><table class="data-grid"><thead><tr>'+headers.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map((row,i)=>'<tr class="'+(mark&&!i?'selected':'')+'">'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function graph(el,a,{debt=false,selectedDate=null,short=false}={}){
  const days=short?a.days.slice(0,91):a.days;
  const series=[],x=days.map(d=>d.date);
  const legend=[];
  function trace(label,field,col,dash='solid',stack=false,fill=false){
    const color={blue:'#365ce5',teal:'#11ad98',gray:'#98a4be',orange:'#da832f'}[col];
    legend.push('<span><i class="'+col+'"></i>'+label+'</span>');
    series.push({x,y:days.map(d=>typeof field==='string'?Number(d[field]):field),
      type:'scatter',name:label,mode:'lines',line:{color,width:dash==='solid'?2.6:1.7,dash,shape:'hv'},
      stackgroup:stack?'loans':undefined,fill:fill?'tozeroy':undefined,fillcolor:stack?color:'rgba(54,92,229,.09)',
      hovertemplate:label+'  S$%{y:,.2f}<extra></extra>'});
  }
  if(debt){
    trace('Revolver','revolver','blue','solid',true);
    if(a.feasible)trace('Trade loans','trade','teal','solid',true);
    trace('Credit limit',a.inputs.limit,'orange','dot');
  }else{
    trace(a.feasible?'With financing':'Revolver only','cash','blue','solid',false,true);
    trace('Before financing','raw','gray','dash');
    trace('Cash reserve',a.inputs.reserve,'orange','dot');
  }
  el.innerHTML='<div class="legend">'+legend.join('')+'</div><div class="plot"></div>';
  const chart=el.lastElementChild;
  const shapes=selectedDate?[{type:'line',x0:selectedDate,x1:selectedDate,yref:'paper',y0:0,y1:1,line:{width:1,color:'#17243f',dash:'dot'}}]:[];
  const multiple=x[0].slice(0,4)!==x.at(-1).slice(0,4);
  Plotly.newPlot(chart,series,{
    margin:{l:46,r:15,t:7,b:33},showlegend:false,shapes,hovermode:'x unified',
    font:{family:'Source, sans-serif',size:14,color:'#6b7b95'},hoverlabel:{bgcolor:'white',font:{color:'#17243f',size:14}},
    xaxis:{type:'date',range:[new Date(Date.parse(x[0])-86400000),new Date(Date.parse(x.at(-1))+86400000)],tickformat:short?'%d %b':multiple?'%b<br>%Y':'%b',dtick:short?1209600000:'M'+Math.ceil(days.length/210),
      tick0:short?x[0]:x[0].slice(0,8)+'01',ticklabelstandoff:7,hoverformat:'%d %b %Y',fixedrange:true,showgrid:false,automargin:true},
    yaxis:{tickformat:'~s',ticklabelstandoff:5,nticks:6,gridcolor:'#e9edf5',zerolinecolor:'#d7dfed',fixedrange:true,rangemode:'tozero',automargin:true}
  },{responsive:true,displayModeBar:false,scrollZoom:false});
}
const observer=new ResizeObserver(()=>{
  if(window.Plotly)all('.js-plotly-plot').forEach(el=>Plotly.Plots.resize(el).catch(()=>{}));
});
observer.observe(content);
function overview(a){
  const i=a.inputs, pay=date(a.days[i.supplier_day-1].date), collect=date(a.days[i.customer_day+i.delay-1].date);
  const bill=cash(i.purchase,i.purchase%1?2:0,'US$')+' supplier payment';
  const note=i.deposit?bill+' and '+cash(i.deposit)+' deposit on '+pay+(i.deposit<i.revenue?' <span>·</span> '+cash(i.revenue-i.deposit)+' due on '+collect:''):
    bill+' on '+pay+' <span>·</span> '+cash(i.revenue,i.revenue%1?2:0)+' customer receipt on '+collect;
  const credit=a.status==='credit_shortfall';
  const gap=credit?'<h3>Close the Funding Gap</h3><div class="gap-amount">'+cash(a.gap)+'</div><p>Increase the shared limit to '+cash(a.required)+' or check an upfront customer deposit.</p><button id="apply-limit" class="primary">Apply Required Limit</button>':
    '<h3>Repayment Shortfall</h3><div class="gap-amount">'+cash(a.gap)+'</div><p>A larger facility alone cannot clear the debt. Review the sale proceeds, deposit and opening cash.</p>';
  const side=a.feasible?'<h3>Peak Funding Mix</h3><p class="hint">'+(+a.peak?date(a.peakDate):'No debt needed')+'</p>'+a.mix:
    '<div class="tile">'+gap+'<button id="check-deposit">Check Deposit</button><div id="deposit-result" class="result"></div><p class="hint">The chart shows the revolver alone because the optimiser found no feasible plan.</p></div>';
  const sizing=i.deposit?'<p>'+cash(i.deposit)+' clears when the supplier is paid. The final customer payment is '+cash(i.revenue-i.deposit)+'.</p><div class="row"><button id="remove-deposit">Remove Deposit</button></div>':
    '<p>Split the offer into equal lots. Float scales the supplier bill and sale together and checks how many whole lots fit.</p><div class="row"><div><label for="lots">Lots Offered</label><input id="lots" type="number" min="1" max="100000" step="1" required value="100"></div><button id="size">Calculate Order Size</button></div><div id="sized" class="result"></div>';
  const assumptions='<p>The supplier bill converts to '+cash(a.invoice)+'. The gross spread is '+cash(a.spread)+'. Net contribution deducts the extra financing cost of accepting the order. '+(a.baseline!=null?'Financing without the order costs '+cash(a.baseline)+' over the same dates.':'The existing portfolio cannot be funded on its own.')+'</p>'+
    '<p>Portfolio includes existing commitments, payroll, rent and monthly statements. Order Only removes those commitments and uses payoff billing. The forecast uses a fixed exchange rate and simulated transactions. The payment delay is assumed known when planning.</p>'+
    '<p>HiGHS minimises interest and fees under one shared limit. Float replays rounded draws and verifies daily reserves and final repayment. Equal-cost allocations can differ by a cent. Fundable orders can still lose money.</p>';
  content.innerHTML=heading('Order Decision',note,badge(a.feasible,credit?'Funding Gap':'Repayment Gap'))+a.metrics+
    (a.contribution!=null&&+a.contribution<0?'<p class="caution">Funding is available, but the order loses money after financing.</p>':'')+
    '<div class="grid"><section class="card chart"><div class="between"><h3>Cash Forecast</h3><div class="toggle" id="time"><button>13W</button><button>Full</button></div></div><div id="forecast"></div></section><section class="card">'+side+'</section></div>'+
    '<section class="card"><h3>Financing Strategies</h3>'+a.policies+
    (!a.feasible&&a.first?'<p class="hint">The revolver first falls '+cash(a.first.gap_sgd)+' below the reserve on '+date(a.first.date)+'.</p>':'')+
    (a.differentEnd?'<p class="hint">Trade-first borrowing runs longer. Savings are shown only for matching horizons.</p>':'')+'</section>'+
    details('Order Sizing & Deposit','ruler',sizing)+details('Model Assumptions & Calculation Notes','info',assumptions);
  const redraw=()=>{
    all('#time button').forEach((b,n)=>{b.setAttribute('aria-pressed',String(n===0?window13:!window13));b.onclick=()=>{window13=n===0;redraw()}});
    clearPlots();graph($('#forecast'),a,{short:window13});
  };
  redraw();
  const apply=(field,delta)=>{if($(field))$(field).onclick=()=>load({...i,...delta})};
  apply('#apply-limit',{limit:+a.required});
  apply('#remove-deposit',{deposit:0});
  if($('#check-deposit'))$('#check-deposit').onclick=async e=>{
    const target=$('#deposit-result');
    e.target.disabled=true;target.textContent='Checking the payment schedule…';
    try{
      const amount=await run('deposit',i);
      if(!target.isConnected)return;
      if(+amount>i.deposit){
        target.innerHTML='<button class="primary" id="apply-deposit">Apply '+cash(amount)+' Deposit</button>';
        apply('#apply-deposit',{deposit:+amount});
      }else target.textContent='No larger deposit could be verified for this order.';
    }catch(error){target.textContent=error.message}finally{e.target.disabled=false}
  };
  if($('#size')){
    $('#lots').oninput=()=>$('#sized').textContent='';
    $('#size').onclick=async e=>{
      const lots=$('#lots'),out=$('#sized'),n=+lots.value;
      if(!lots.reportValidity())return;
      out.textContent='Checking whole lots…';e.target.disabled=true;
      try{
        const s=await run('size',i,{lots:n});
        if(!out.isConnected||+lots.value!==n)return;
        if(!s.accepted_lots)out.textContent=s.accepted_lots===null?'The existing portfolio also fails. No tested quantity was feasible.':'Only the existing portfolio cleared. No new lots fit this scenario.';
        else{
          out.innerHTML='<p><b>'+s.accepted_lots+' of '+n+' lots</b> passed. Supplier cost '+cash(s.purchase_usd,2,'US$')+' · Revenue '+cash(s.revenue_sgd)+'</p>'+
            (s.accepted_lots<n?'<button id="apply-size" class="primary">Apply Sized Order</button>':'');
          apply('#apply-size',{purchase:+s.purchase_usd,revenue:+s.revenue_sgd});
        }
      }catch(error){out.textContent=error.message}finally{e.target.disabled=false}
    };
  }
}
function calendar(a){
  const i=a.inputs,d=a.days,last=d.at(-1);
  const peak=d.reduce((x,y)=>+x.revolver + +x.trade >= +y.revolver + +y.trade?x:y).date;
  if(!selected||!d.some(day=>day.date===selected))selected=a.peakDate||a.low||d[0].date;
  if(!d.some(day=>day.date===selected))selected=d[0].date;
  const jumps=[['Supplier',d[i.supplier_day-1].date]];
  if(i.deposit<i.revenue)jumps.push(['Collection',d[i.customer_day+i.delay-1].date]);
  jumps.push(['Peak Debt',peak]);
  content.innerHTML=heading('Cash Calendar',date(d[0].date)+' – '+date(last.date)+' <span>·</span> '+(a.feasible?'Optimised financing':'Revolver only · Diagnostic after any breach'))+
    '<section class="card"><div class="row"><div><label for="day">Inspect a Date</label><input id="day" type="date" min="'+d[0].date+'" max="'+last.date+'"></div>'+
    jumps.map(([name,when])=>'<button data-date="'+when+'">'+name+'</button>').join('')+'</div><div id="movements"></div></section>'+
    '<section class="card short"><h3>Daily Cash</h3><div id="daily"></div></section><section class="card short"><h3>Outstanding Debt</h3><div id="loans"></div></section>';
  function pick(when){
    const idx=d.findIndex(r=>r.date===when);
    if(idx<0){$('#day').value=selected;return}
    const r=d[idx];selected=when;$('#day').value=when;
    $('#movements').innerHTML=table(['Day '+(idx+1),'Operating Net','Draws','Debt Service','Closing Cash'],[[date(when),cash(r.net),cash(r.draws),cash(r.paid),cash(r.cash)]])+
      (r.entries.length?table(['Cash Movement','Reference','Amount'],r.entries.map(([type,ref,value])=>[esc(type),esc(ref),cash(value)])):'<p class="hint">No cash movements on this date.</p>')+
      '<p class="hint">Opening cash '+cash(r.opening)+' · Unused credit '+cash(r.headroom)+' · Reserve gap '+cash(r.gap)+'</p>';
    clearPlots();graph($('#daily'),a,{selectedDate:when});graph($('#loans'),a,{debt:true,selectedDate:when});
  }
  $('#day').onchange=e=>pick(e.target.value);
  for(const b of all('[data-date]'))b.onclick=()=>pick(b.dataset.date);
  pick(selected);
}
async function scenarios(a,id){
  const i=a.inputs;
  const changes=[{}, {delay:i.delay+30},{fx:+(i.fx*1.05).toFixed(4)},{limit:+(i.limit*.8).toFixed(2)},
    {revolver_apr:+(i.revolver_apr+2).toFixed(2),trade_apr:+(i.trade_apr+2).toFixed(2)}];
  const labels=['Current settings','30 more days late','USD up 5%','Credit cut 20%','Rates up 2 pp'];
  const results=await Promise.all(changes.map(change=>forecast({...i,...change})));
  if(id!==epoch)return;
  content.innerHTML=heading('Scenario Comparison','Each stress test changes one assumption in your current forecast.')+
    '<section class="card"><h3>Stress Tests</h3>'+
    table(['Scenario','Peak Debt','Cost','Net Contribution','Shortfall','Status'],results.map((s,n)=>[labels[n],cash(s.peak),cash(s.cost),cash(s.contribution),+s.gap?cash(s.gap):'—',badge(s.feasible,s.status==='credit_shortfall'?'Credit Gap':'Payoff Gap')]),true)+
    '<p class="hint">Rates rise by two percentage points on both facilities. Each change is assumed known when planning.</p></section>'+
    '<section class="card short"><div class="row"><div><label for="stress">Inspect a Scenario</label><select id="stress">'+
    labels.slice(1).map((s,n)=>'<option value="'+(n+1)+'">'+s+'</option>').join('')+
    '</select></div><button class="primary" id="apply-stress">Use Scenario</button></div><div id="scenario"></div></section>';
  function inspect(n){
    stress=n;$('#stress').value=n;
    const b=results[n],p=b.inputs;
    const canApply=p.delay<=120&&p.revolver_apr<=100&&p.trade_apr<=100&&p.fx<=100;
    $('#apply-stress').disabled=!canApply;
    $('#apply-stress').onclick=()=>{page='order';load(p);window.scrollTo(0,0)};
    clearPlots();
    $('#scenario').innerHTML=b.policies+'<p class="hint">'+
      (b.feasible?'':b.required?'Required credit under this stress is '+cash(b.required)+'. ':'Final repayment fails even with more credit. ')+
      (canApply?'Select Use Scenario to apply this forecast before exporting.':'This stress exceeds the editable range of the controls.')+'</p><div id="stress-chart"></div>';
    graph($('#stress-chart'),b);
  }
  $('#stress').onchange=e=>inspect(+e.target.value);
  inspect(stress);
}
window.addEventListener('DOMContentLoaded',async()=>{
  try{
    const examples=await setup;
    for(const a of examples)cache.set(key(a.inputs),a);
    presets=examples.slice(0,5).map(a=>a.inputs);
    if(!window.Plotly)throw Error('Chart assets failed to load. Refresh the page to retry.');
    await load(presets[0]);
  }catch(e){content.textContent=e.message}
});
