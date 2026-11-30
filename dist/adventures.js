const objectives = [
  {
    id:'first-walk',
    label:'Première patte',
    description:'Enregistrer une première promenade, même courte.',
    art:'paw',
    counter:'walks',
    goal:1,
  },
  {
    id:'walk-again',
    label:'On y retourne',
    description:'Enregistrer deux promenades à son rythme.',
    art:'trail',
    counter:'walks',
    goal:2,
  },
  {
    id:'first-mark',
    label:'Terrain de jeu',
    description:'Poser une empreinte qui compte sur la carte.',
    art:'territory',
    counter:'marks',
    goal:1,
  },
];

const array = value => Array.isArray(value) ? value : [];
const count = value => Number.isSafeInteger(value) && value>=0 ? value : undefined;
const isCell = value => typeof value==='string' && /^[0-9a-f]{15}$/i.test(value);
const acceptedKinds = new Set(['conquis','renforcé','contesté']);

function savedWalk(walk) {
  return typeof walk?.id==='string' && walk.id.trim()!=='' &&
    Number.isSafeInteger(walk.started) && walk.started>=0 &&
    Number.isSafeInteger(walk.ended) && walk.ended>=walk.started;
}

function acceptedMark(mark) {
  return isCell(mark?.cell) && acceptedKinds.has(mark.kind);
}

export function getAdventureProgress(profile, recent) {
  const walks=array(profile?.walks).filter(savedWalk);
  const walkCount=count(profile?.adventureStats?.walkCount) ?? new Set(walks.map(walk=>walk.id)).size;
  const markCount=count(profile?.adventureStats?.markCount) ?? 0;
  const hasMark=markCount>0 || walks.some(walk=>(count(walk.marks) ?? 0)>0) ||
    [profile?.markLog,profile?.marks,profile?.claims,recent?.marks].some(records=>array(records).some(acceptedMark)) ||
    array(recent?.territories).some(record=>record?.mine===true && isCell(record.cell) &&
      Number.isFinite(record.score) && record.score>0);
  const current={walks:walkCount,marks:Number(hasMark)};
  return objectives.map(({counter,...objective})=>{
    const progress=Math.min(objective.goal,current[counter]);
    return {...objective,progress,unlocked:progress===objective.goal};
  });
}
