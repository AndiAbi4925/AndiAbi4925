import { mkdir, writeFile } from 'node:fs/promises';
import { ArcadeRenderer } from 'pacman-contribution-graph';

const user = process.env.PROFILE_USERNAME || 'AndiAbi4925';
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
const output = 'assets/generated';
const fixture = process.argv.includes('--fixture');
if (!token && !fixture) throw new Error('Missing GitHub Actions token');

const headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'User-Agent': 'abi-profile-generator', 'X-GitHub-Api-Version': '2022-11-28' };
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
const num = v => new Intl.NumberFormat('en-US').format(v);
const format = date => date.toISOString().slice(0,10);
const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar {
      totalContributions
      weeks { contributionDays { date contributionCount } }
    }}
  }
}`;

async function github(path, options = {}) {
  const response = await fetch('https://api.github.com' + path, { ...options, headers: { ...headers, ...options.headers } });
  if (!response.ok) throw new Error('GitHub API returned ' + response.status + ' for ' + path);
  return response.json();
}
async function getData() {
  if (fixture) {
    const weeks = Array.from({length: 52}, (_, w) => ({contributionDays: Array.from({length: 7}, (_, d) => ({
      date: format(new Date(Date.UTC(2026,0,1+w*7+d))), contributionCount: (w*3+d*7)%19
    }))}));
    return { calendar: {weeks,totalContributions:weeks.flatMap(w=>w.contributionDays).reduce((s,d)=>s+d.contributionCount,0)},
      repos: [{language:'TypeScript',stargazers_count:5},{language:'Python',stargazers_count:1},{language:'TypeScript',stargazers_count:0}]};
  }
  const response = await github('/graphql', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({query,variables:{login:user}})});
  if (response.errors || !response.data?.user?.contributionsCollection?.contributionCalendar) {
    throw new Error('Unable to query contribution calendar: ' + JSON.stringify(response.errors || []));
  }
  const repos = [];
  for (let page=1;page<=10;page++) {
    const chunk = await github('/users/'+encodeURIComponent(user)+'/repos?type=owner&per_page=100&page='+page);
    repos.push(...chunk.filter(repo=>!repo.private && !repo.fork && repo.name.toLowerCase() !== user.toLowerCase()));
    if(chunk.length < 100) break;
  }
  return { calendar:response.data.user.contributionsCollection.contributionCalendar, repos };
}
function scoreboard({calendar,repos}) {
  const days=calendar.weeks.flatMap(w=>w.contributionDays).sort((a,b)=>a.date.localeCompare(b.date));
  const active=days.filter(d=>d.contributionCount>0).length;
  let best=0, streak=0;
  for(const d of days) {streak=d.contributionCount>0?streak+1:0;best=Math.max(best,streak);}
  let current=0;
  for(let i=days.length-1;i>=0;i--) {
    const d=days[i]; if (i===days.length-1 && !d.contributionCount) continue;
    if(!d.contributionCount)break; current++;
  }
  const stars=repos.reduce((s,r)=>s+r.stargazers_count,0);
  const languageCount={};
  for(const repo of repos) if(repo.language) languageCount[repo.language]=(languageCount[repo.language]||0)+1;
  const langs=Object.entries(languageCount).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const weekly=calendar.weeks.slice(-15,-1).map(w=>w.contributionDays.reduce((s,d)=>s+d.contributionCount,0));
  const max=Math.max(...weekly,1);
  const colors=['#80e8d6','#c1a7ff','#ffca75'];
  const metrics=[[num(calendar.totalContributions),'CONTRIBUTIONS (1Y)'],[num(active),'ACTIVE DAYS (1Y)'],[num(current)+'d','CURRENT STREAK'],[num(best)+'d','LONGEST STREAK'],[num(repos.length),'PUBLIC ORIGINAL REPOS'],[num(stars),'PUBLIC REPO STARS']];
  const metricsSvg=metrics.map(([v,l],i)=>{
    const x=42+(i%3)*348,y=89+Math.floor(i/3)*91;
    return `<g><rect x="${x}" y="${y}" width="321" height="75" rx="5" fill="#191d31" stroke="#33354f"/><rect x="${x}" y="${y}" width="5" height="75" fill="${colors[i%3]}"/><text x="${x+18}" y="${y+34}" fill="${colors[i%3]}" font-size="28" font-weight="700">${escape(v)}</text><text x="${x+18}" y="${y+57}" font-size="13" fill="#c6c9db" letter-spacing=".6">${l}</text></g>`;
  }).join('');
  const bars=weekly.map((n,i)=>{
    const h=Math.max(n>0?5:2, Math.round(n/max*90)), x=49+i*44;
    return `<g><rect x="${x}" y="319" width="32" height="90" rx="3" fill="#24283e"/><rect x="${x}" y="${409-h}" width="32" height="${h}" rx="3" fill="${i===weekly.length-1?'#ffca75':'#80e8d6'}" opacity="${.55+i/weekly.length*.45}"><title>${n} contributions</title></rect></g>`;
  }).join('');
  const languages=langs.map(([l,n],i)=>`<g><rect x="735" y="${320+i*29}" width="10" height="10" fill="${colors[i]}"/><text x="756" y="${330+i*29}" fill="#e0e3f1" font-size="16">${escape(l)}</text><text x="1044" text-anchor="end" y="${330+i*29}" fill="${colors[i]}" font-size="16">${num(n)} repos</text></g>`).join('');
  const milestones=[
    [repos.length>=1,'FIRST REPO'],[repos.length>=10,'BUILT 10+ REPOS'],[calendar.totalContributions>=100,'100+ CONTRIBUTIONS'],[best>=7,'7-DAY STREAK']
  ].map(([achieved,label],i)=>{
    const x=42+i*259, c=achieved?colors[i%3]:'#71768a';
    return `<g><rect x="${x}" y="476" width="242" height="49" rx="5" fill="#191d31" stroke="${achieved?'#525777':'#33354f'}"/><path d="M${x+12} 490h6v-5h12v5h6v10h-6v6h-12v-6h-6z" fill="${c}"/><text x="${x+46}" y="505" font-size="13" font-weight="700" fill="${c}">${label}</text><title>${achieved?'Unlocked':'Not yet unlocked'}</title></g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="570" viewBox="0 0 1100 570" role="img" aria-labelledby="title desc">
<title id="title">GitHub scoreboard for ${escape(user)}</title><desc id="desc">GitHub statistics, activity over the last fourteen completed weeks, public repository primary languages and milestone badges. Updated ${format(new Date())}.</desc>
<style>text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace} @media(prefers-reduced-motion:no-preference){.signal{animation:signal 2s ease-in-out infinite alternate}} @keyframes signal{to{opacity:.3}}</style>
<rect width="1100" height="570" rx="14" fill="#101326"/><rect x="10" y="10" width="1080" height="550" rx="8" fill="none" stroke="#444660"/>
<rect x="42" y="38" width="10" height="10" fill="#80e8d6" class="signal"/><text x="63" y="49" font-size="21" font-weight="700" fill="#f1f3ff">GITHUB SCOREBOARD</text><text x="1058" y="49" text-anchor="end" font-size="14" fill="#c6c9db">SYNC ${format(new Date())} UTC</text><path d="M42 65H1058" stroke="#41405d"/>
${metricsSvg}
<text x="42" y="296" fill="#f1f3ff" font-weight="700" font-size="17">CODING ACTIVITY · LAST 14 COMPLETE WEEKS</text><text x="735" y="296" fill="#f1f3ff" font-size="16" font-weight="700">PRIMARY LANGUAGES</text>
${bars}<text x="49" y="430" fill="#c6c9db" font-size="13">OLDER</text><text x="652" y="430" fill="#c6c9db" font-size="13" text-anchor="end">RECENT</text>
<path d="M708 284V439" stroke="#41405d"/>${languages}
<text x="735" y="423" font-size="12" fill="#c6c9db">By public repo count, not coding time</text>
<path d="M42 445H1058" stroke="#41405d"/><text x="42" y="466" fill="#f1f3ff" font-size="16" font-weight="700">MILESTONES</text>${milestones}
<text x="42" y="547" font-size="12" fill="#c6c9db">Calendar as visible to this workflow; public non-fork repositories exclude this profile README.</text>
</svg>`;
}
function generateGame(theme) {
  return new Promise((resolve,reject) => {
    let svg='';
    const timeout=setTimeout(()=>reject(new Error('Pac-Man generation timeout: '+theme)),9*60*1000);
    const renderer=new ArcadeRenderer({
      game:'pacman',
      username:user,
      platform:fixture?'scenario':'github',
      scenario:fixture?'checkerboard':undefined,
      gameTheme:theme,
      playerStyle:'opportunistic',
      showMonthLabels:true,
      githubSettings:fixture?undefined:{accessToken:token},
      svgCallback:content=>{svg=content;},
      pointsIncreasedCallback:()=>{},
      gameOverCallback:()=>{clearTimeout(timeout); if(!svg || !svg.includes('<svg')) reject(new Error('No SVG produced')); else resolve(svg);}
    });
    Promise.resolve(renderer.start()).catch(e=>{clearTimeout(timeout);reject(e);});
  });
}
await mkdir(output,{recursive:true});
const data=await getData();
await writeFile(output+'/scoreboard.svg',scoreboard(data));
console.log('Scoreboard ready.');
for(const [theme,suffix] of [['github','light'],['github-dark','dark']]) {
  const svg=await generateGame(theme);
  await writeFile(output+'/pacman-'+suffix+'.svg',svg);
  console.log('Pac-Man '+suffix+' ready ('+svg.length+' bytes).');
}
