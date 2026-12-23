import { writeFileSync } from "node:fs";
import { brandPosters, worldEvents, topics } from "../src/app/social/data";

const FIRST = ["Alex","Sam","Jordan","Taylor","Morgan","Casey","Riley","Jamie","Drew","Avery","Quinn","Reese","Parker","Cameron","Dakota","Skylar","Rowan","Emerson","Hayden","Sage","Devon","Kendall","Peyton","Logan","Harper","Elliot","Finley","Sawyer","Riley","Blake","Charlie","Dylan","Eden","Frankie","Gray","Harper","Indie","Jules","Kit","Lane","Marlow","Nico","Oakley","Piper","Quinn","River","Sloane","Tatum","Umber","Vesper","Wren","Xander","Yara","Zion"];
const LAST = ["Rivera","Chen","Patel","Kim","Garcia","Lee","Nguyen","Smith","Johnson","Williams","Brown","Jones","Miller","Davis","Martinez","Lopez","Gonzalez","Wilson","Anderson","Thomas","Taylor","Moore","Jackson","Martin","Lee","Perez","Thompson","White","Harris","Sanchez","Clark","Ramirez","Lewis","Robinson","Walker","Young","Allen","King","Wright","Scott","Torres","Nguyen","Hill","Flores","Green","Adams","Nelson","Baker","Hall","Rivera","Campbell","Mitchell","Carter","Roberts","Gomez","Phillips","Evans","Turner","Diaz","Parker","Cruz","Edwards","Collins","Reyes","Stewart","Morris","Morales","Murphy","Cook","Rogers","Gutierrez","Ortiz","Morgan","Cooper","Peterson","Bailey","Reed","Kelly","Howard","Ramos","Cox","Diaz","Richardson","Wood","Watson","Brooks","Bennett","Gray","James","Reyes","Cruz","Hughes","Price","Myers","Long","Foster","Sanders","Ross","Morales","Powell","Sullivan","Russell","Ortiz","Jenkins","Gutierrez","Perry","Butler","Barnes","Fisher"];
const COLORS = ["#3b82f6","#9b72f2","#10b981","#f59e0b","#ef4444","#06b6d4","#8b5cf6","#ec4899","#14b8a6","#f97316","#6366f1","#84cc16"];
const INTERESTS = topics.length ? [...topics] : ["AI","Tech","Space","Science","Finance","Sports","Gaming","Music","Climate","World","Social"];

function pick<T>(a: T[]): T { return a[Math.floor(Math.random()*a.length)]!; }
function uid(i: number) { return `seed-${i.toString(36).padStart(6,"0")}`; }
// Deterministic, always-valid image URL (picsum is stable per seed and never 404s,
// unlike the topic keywords previously stored in worldEvents.img).
let seedCounter = 0;
function imgFor(topic: string, text: string): string {
  seedCounter++;
  let h = 0;
  const s = `${topic}|${text}`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return `https://picsum.photos/seed/${h.toString(36)}-${seedCounter}/1600/900`;
}

// Build 200 profiles: brands first, then community.
const profiles: any[] = [];
const brandProfiles = brandPosters.map((b, i) => ({
  id: `brand-${b.handle.toLowerCase()}`,
  name: b.name,
  username: b.handle,
  from_color: b.from,
  to_color: b.to,
  interests: [b.topic, ...b.hashtags.slice(0,2).map(h=>h.replace("#",""))],
  logo: b.logo,
  verified: !!b.verified,
}));
profiles.push(...brandProfiles);

const COMMUNITY_COUNT = 200 - brandProfiles.length;
for (let i = 0; i < COMMUNITY_COUNT; i++) {
  const first = pick(FIRST);
  const last = pick(LAST);
  const name = `${first} ${last}`;
  const handle = (first[0] + last).toLowerCase().replace(/[^a-z0-9]/g,"") + (i % 7 === 0 ? (i%99).toString() : "");
  profiles.push({
    id: `user-${uid(i)}`,
    name,
    username: handle,
    from_color: pick(COLORS),
    to_color: pick(COLORS),
    interests: [pick(INTERESTS), pick(INTERESTS)].filter((v,idx,arr)=>arr.indexOf(v)===idx),
    verified: Math.random() < 0.08,
  });
}

// Build 200 posts: 1 branded per ~4-5 community posts.
const posts: any[] = [];
const now = Date.now();
let brandIdx = 0;
for (let i = 0; i < 200; i++) {
  const isBrand = (i % 5 === 0) && brandIdx < brandProfiles.length;
  let author: any;
  let topic: string;
  let body: string;
  let img: string;
  if (isBrand) {
    author = brandProfiles[brandIdx % brandProfiles.length];
    brandIdx++;
    const ev = pick(worldEvents.filter(e => e.topic === author.interests?.[0]) || worldEvents);
    topic = ev.topic;
    body = ev.text;
    img = imgFor(topic, body);
  } else {
    const p = profiles[brandProfiles.length + (i % COMMUNITY_COUNT)];
    author = p;
    const ev = pick(worldEvents);
    topic = ev.topic;
    body = ev.text;
    img = imgFor(topic, body);
  }
  const created = new Date(now - (200 - i) * 60_000 * (1 + Math.random()*3)).toISOString();
  posts.push({
    id: `seed-post-${i.toString(36).padStart(6,"0")}`,
    author,
    topic,
    img,
    media: [],
    body,
    created,
    likeCount: Math.floor(Math.random()*240),
    repostCount: Math.floor(Math.random()*40),
    commentCount: Math.floor(Math.random()*25),
    liked: false,
    reposted: false,
  });
}

// Sort newest first
posts.sort((a,b) => new Date(b.created).getTime() - new Date(a.created).getTime());

const seed = { profiles, posts, generatedAt: new Date().toISOString() };
writeFileSync("public/social-seed.json", JSON.stringify(seed));
console.log(`Wrote ${profiles.length} profiles and ${posts.length} posts to public/social-seed.json`);