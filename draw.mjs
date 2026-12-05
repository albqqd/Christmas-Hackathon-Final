import { randomInt } from 'node:crypto';
function shuffle(xs, rng) { const a=[...xs]; for(let i=a.length-1;i>0;i--){const j=rng(i+1); [a[i],a[j]]=[a[j],a[i]];} return a; }
// Randomized augmenting-path bipartite matching. Finds a perfect matching if one exists.
// Randomized, but not guaranteed uniform over all valid perfect matchings.
export function draw(ids, exclusions=[], rng=randomInt){
  if(ids.length<3 || new Set(ids).size!==ids.length) throw new Error('Для жеребьёвки нужны минимум 3 разных участника.');
  const forbidden=new Set(exclusions.flatMap(([a,b])=>[JSON.stringify([a,b]),JSON.stringify([b,a])]));
  const options=new Map(ids.map(a=>[a,shuffle(ids.filter(b=>a!==b&&!forbidden.has(JSON.stringify([a,b]))),rng)]));
  const matched=new Map();
  function augment(a,seen){for(const b of options.get(a)){if(seen.has(b))continue;seen.add(b);if(!matched.has(b)||augment(matched.get(b),seen)){matched.set(b,a);return true;}}return false;}
  for(const a of shuffle(ids,rng))if(!augment(a,new Set()))throw new Error('С этими исключениями жеребьёвка невозможна. Уберите одно из ограничений.');
  return Object.fromEntries([...matched].map(([b,a])=>[a,b]));
}
