const choose = items => items[Math.floor(Math.random()*items.length)];

export function generateGraph() {
  const size = choose([4,5,6,7,8]);
  const positions = [[36,109]];
  const columns = Math.ceil((size-1)/2);
  const available = [[0,1],[0,2]];
  for (let col=1; col<=columns; col++) {
    const top=positions.length, paired=top+1<size;
    const x=36+468*col/columns;
    positions.push([x,paired ? 42 : 109]);
    if (paired) {
      positions.push([x,176]);
      available.push([top,top+1]);
    }
    if (col>1) {
      available.push([top-2,top],[top-1,paired ? top+1 : top]);
      if (paired) available.push(choose([[top-2,top+1],[top-1,top]]));
    }
  }
  const labels = [1];
  const pool = Array.from({length:size-1},(_,i)=>i+2);
  while (pool.length) labels.push(...pool.splice(Math.floor(Math.random()*pool.length),1));
  const edges = [];
  function add(from,to) {
    edges.push({from:labels[from], to:labels[to], weight:Math.floor(Math.random()*10)});
    available.splice(available.findIndex(pair => pair.includes(from) && pair.includes(to)),1);
  }
  add(0,1);
  add(0,2);
  const reached = new Set([0,1,2]);
  while (reached.size < labels.length) {
    const pair = choose(available.filter(([a,b]) => reached.has(a) !== reached.has(b)));
    const [from,to] = reached.has(pair[0]) ? pair : [...pair].reverse();
    add(from,to);
    reached.add(to);
  }
  const count = edges.length + Math.min(available.length, choose([2,3,4]));
  while (edges.length < count) {
    const pair = choose(available);
    add(...(Math.random()<0.5 ? pair : [...pair].reverse()));
  }
  return {labels,edges,positions,target:choose(labels.slice(1))};
}

export function initialState(count) {
  return {distance:Array.from({length:count},(_,i)=>i===0 ? 0 : Infinity),
    previous:Array(count).fill(null), marked:[]};
}

export function candidates(state) {
  const remaining = state.distance.map((_,i)=>i+1).filter(n=>!state.marked.includes(n));
  const minimum = Math.min(...remaining.map(n=>state.distance[n-1]));
  return remaining.filter(n=>state.distance[n-1]===minimum);
}

export function advance(state,node,edges) {
  const distance = [...state.distance], previous = [...state.previous];
  for (const {from,to,weight} of edges) {
    if (from !== node) continue;
    const length = state.distance[from-1]+weight;
    if (length < distance[to-1]) {
      distance[to-1] = length;
      previous[to-1] = node;
    }
  }
  return {distance,previous,marked:[...state.marked,node]};
}

export function parseEntry(raw,row) {
  const value = raw.trim();
  if (row==='distance' && /^\+?(?:∞|inf|infinity)$/i.test(value)) return Infinity;
  if (row==='previous' && /^[-–—−]$/.test(value)) return null;
  return /^\d+$/.test(value) ? Number(value) : NaN;
}
