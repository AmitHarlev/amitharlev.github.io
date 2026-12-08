import {generateGraph,initialState,candidates,advance,parseEntry} from './model.mjs';

const el = id => document.getElementById(id);
let nodes;
const rows = {distance:'BestSoFar',previous:'Previous'};
const format = value => value === Infinity ? '+∞' : value === null ? '–' : String(value);
let graph, accepted, selected;

function drawGraph() {
  const {positions,target}=graph;
  let svg = '<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#406260"/></marker></defs>';
  for (const {from,to,weight} of graph.edges) {
    const [x,y] = positions[graph.labels.indexOf(from)];
    const [u,v] = positions[graph.labels.indexOf(to)];
    const length = Math.hypot(u-x,v-y), dx=(u-x)/length, dy=(v-y)/length;
    const mx=(x+u)/2, my=(y+v)/2;
    svg += `<line x1="${x+19*dx}" y1="${y+19*dy}" x2="${u-22*dx}" y2="${v-22*dy}" stroke="#406260" stroke-width="2" marker-end="url(#tip)"/>
      <circle cx="${mx}" cy="${my}" r="12" fill="#eaf3f1"/><text x="${mx}" y="${my}" fill="#375852">${weight}</text>`;
  }
  graph.labels.forEach((n,i)=>{
    const [x,y]=positions[i];
    if (n===target) svg += `<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="#9a5117" stroke-width="2"/>`;
    svg += `<circle cx="${x}" cy="${y}" r="18" fill="${n===1?'#146860':'white'}" stroke="#146860" stroke-width="2"/><text x="${x}" y="${y}" fill="${n===1?'white':'#172e37'}">${n}</text>`;
  });
  el('drawing').innerHTML=svg;
  const description=[...graph.edges].sort((a,b)=>a.from-b.from || a.to-b.to)
    .map(e=>`From ${e.from} to ${e.to}, length ${e.weight}.`).join(' ');
  el('drawing').setAttribute('aria-label', 'Weighted directed graph. '+description);
}

function table(state,editable) {
  const headers = nodes.map(n=>{
    const marked = state.marked.includes(n);
    const label = n+(marked?'*':'');
    const cell = editable ? `<button type="button" data-node="${n}" aria-label="Mark node ${n}" aria-pressed="${Boolean(marked)}" ${marked?'disabled':''}>${label}</button>` : label;
    return `<th scope="col">${cell}</th>`;
  });
  const body = Object.entries(rows).map(([key,name])=>{
    const cells = nodes.map(n=>{
      const value = format(state[key][n-1]);
      return editable ? `<td><input aria-label="${name} for node ${n}" data-row="${key}" data-node="${n}" value="${value}" autocomplete="off" spellcheck="false"></td>` : `<td>${value}</td>`;
    });
    return `<tr><th scope="row">${name}</th>${cells.join('')}</tr>`;
  });
  return `<thead><tr><th scope="col">Node</th>${headers.join('')}</tr></thead><tbody>${body.join('')}</tbody>`;
}

function recordTable(title,state) {
  accepted.push(state);
  el('past').insertAdjacentHTML('beforeend',`<h2>${title}</h2><div class="scroll"><table aria-label="${title}">${table(state,false)}</table></div>`);
}

function renderStage() {
  const state=accepted.at(-1);
  const step=accepted.length, done=state.marked.includes(graph.target);
  selected=null;
  el('stage').textContent=done?'Target reached':`Iteration ${step}`;
  el('prompt').textContent=done?`Shortest distance: ${state.distance[graph.target-1]}`:
    'Select a node heading to star it, then update the table.';
  el('exercise').hidden=done;
  el('sheet').innerHTML=done?'':table(state,true);
  el('route').hidden=!done;
  if (done) {
    const path=[];
    for (let n=graph.target; n!==null; n=state.previous[n-1]) path.unshift(n);
    el('path').textContent=path.join(' → ');
  }
}

function feedback(message,error=false) {
  el('feedback').textContent=message;
  el('feedback').classList.toggle('error',error);
}

el('sheet').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if (!button || button.disabled) return;
  selected=Number(button.dataset.node);
  for (const b of el('sheet').querySelectorAll('button:not(:disabled)')) {
    const active=Number(b.dataset.node)===selected;
    b.setAttribute('aria-pressed',String(active));
    b.textContent=b.dataset.node+(active?'*':'');
  }
  el('sheet').querySelectorAll('[aria-invalid]').forEach(input=>input.removeAttribute('aria-invalid'));
  feedback('');
});
el('sheet').addEventListener('input',event=>event.target.removeAttribute('aria-invalid'));

el('exercise').addEventListener('submit',event=>{
  event.preventDefault();
  const state=accepted.at(-1);
  if (state.marked.includes(graph.target)) return;
  if (!candidates(state).includes(selected)) {
    feedback(selected?'Star an unmarked node with minimum BestSoFar.':'Select a node to star.',true);
    return;
  }
  const expected=advance(state,selected,graph.edges);
  const errors=[];
  for (const input of el('sheet').querySelectorAll('input')) {
    const {node,row}=input.dataset;
    const wrong=parseEntry(input.value,row)!==expected[row][Number(node)-1];
    input.setAttribute('aria-invalid',String(wrong));
    if (wrong) errors.push(input);
  }
  if (errors.length) {
    const {row,node}=errors[0].dataset;
    feedback(`${errors.length} incorrect ${errors.length===1?'entry':'entries'}. Check ${rows[row]} for node ${node}.`,true);
    errors[0].focus();
    return;
  }
  const title=el('stage').textContent;
  recordTable(title,expected);
  renderStage();
  feedback(`${title} is correct.`);
  el('stage').focus();
});

function newGraph() {
  graph=generateGraph();
  nodes=Array.from({length:graph.labels.length},(_,i)=>i+1);
  el('target').textContent=graph.target;
  el('route').open=false;
  el('path').textContent='';
  accepted=[];
  el('past').replaceChildren();
  recordTable('Initialization',initialState(nodes.length));
  feedback('');
  drawGraph();
  renderStage();
}
el('new').addEventListener('click',()=>{newGraph(); el('stage').focus()});
newGraph();
