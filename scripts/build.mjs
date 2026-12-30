// Generate both themes offline. Most icon paths from https://github.com/simple-icons/simple-icons (CC0).
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const icons = JSON.parse(readFileSync('scripts/icons.json','utf8'));
const tracks=JSON.parse(readFileSync('scripts/stack.json','utf8'));
const summaryFile='scripts/summary.json';
const sum = rows=>rows.flat().reduce((a,b)=>a+(b??0),0);
const update=process.argv.includes('--refresh');
const levelNames=['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'];
const readGrid=()=>readFileSync('scripts/calendar.csv','utf8').trim().split(/\r?\n/).map(r=>r.split(',').map(v=>v==='-'?null:Number(v)));
async function refresh(){
  if(!process.env.GITHUB_TOKEN) throw Error('Missing GitHub token');
  let cursor=null, cal, languages={}, publicCount=0;
  do{
    const query=`query($cursor:String,$withCalendar:Boolean!){
      user(login:"MhmdRayanm7"){
        contributionsCollection @include(if:$withCalendar){contributionCalendar{
          totalContributions weeks{firstDay contributionDays{weekday contributionCount contributionLevel}}
        }}
        repositories(first:100,after:$cursor,privacy:PUBLIC,ownerAffiliations:[OWNER]){
          nodes{name isFork primaryLanguage{name}}
          pageInfo{hasNextPage endCursor}
        }
      }
    }`;
    const res=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{cursor,withCalendar:!cursor}})});
    const result=await res.json(), user=result.data?.user;
    if(result.errors) console.error(result.errors.map(e=>e.message));
    if(!res.ok || result.errors || !user?.repositories)throw Error('Incomplete profile response. Original artwork preserved.');
    cal??=user.contributionsCollection.contributionCalendar;
    for(const {name,isFork,primaryLanguage} of user.repositories.nodes){
      publicCount++;
      if(isFork || !primaryLanguage || name.toLowerCase()==='mhmdrayanm7')continue;
      const lang=primaryLanguage.name;
      languages[lang]=(languages[lang]||0)+1;
    }
    const {hasNextPage,endCursor}=user.repositories.pageInfo;
    cursor=hasNextPage?endCursor:null;
  }while(cursor);
  const matrix=fn=>Array.from({length:7},(_,i)=>cal.weeks.map(w=>{
    const d=w.contributionDays.find(item=>item.weekday===i);
    return d?fn(d):null;
  }));
  const rows=matrix(d=>d.contributionCount);
  const levels=matrix(d=>levelNames.indexOf(d.contributionLevel));
  if(sum(rows)!==cal.totalContributions||levels.flat().includes(-1))throw Error('Calendar mismatch');
  return {rows,summary:{start:cal.weeks[0].firstDay,publicCount,languages,levels}};
}
const {rows,summary}=update?await refresh():{rows:readGrid(),summary:JSON.parse(readFileSync(summaryFile,'utf8'))};
if(rows.length!==7||rows.some(r=>r.length<51||r.length>54||r.some(x=>x!==null&&(!Number.isInteger(x)||x<0)))) throw Error('Invalid calendar');
if(update){
  console.log('Calendar:', sum(rows), 'contributions. Public repositories:', summary.publicCount, 'Language counts:', summary.languages);
  writeFileSync('scripts/calendar.csv',rows.map(row=>row.map(v=>v??'-').join(',')).join('\n')+'\n');
  writeFileSync(summaryFile,JSON.stringify(summary,null,2)+'\n');
}
const H=1648;
const themes={
 dark:{bg:'#0d1117',ink:'#d6dee7',body:'#b3bfcc',mid:'#93a2b3',rim:'#354354',low:'#202b38',tile:'#151d27',shine:'#e0edff',shade:'#080c12',grid:'#667e98',wire:'#778ea7'},
 light:{bg:'#f2f2f2',ink:'#303030',body:'#494949',mid:'#626262',rim:'#c6c6c6',low:'#dfdfdf',tile:'#eeeeee',shine:'#fafafa',shade:'#333',grid:'#797979',wire:'#777777'}
};
const rect=(x,y,w,h,fill,rx=0,attr='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}" ${attr}/>`;
const path=(d,col,w=1,attr='')=>`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" ${attr}/>`;
const txt=(x,y,s,size,color,weight=400,anchor='start',ls=0)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${ls}">${s.replaceAll('&','&amp;')}</text>`;
const group=(x,y,b)=>`<g transform="translate(${x} ${y})">${b}</g>`;
const use=(id,x,y,size,color)=>`<use href="#${id}" xlink:href="#${id}" width="${size}" height="${size}" x="${x-size/2}" y="${y-size/2}" fill="${color}"/>`;
const symbols=Object.entries(icons).map(([id,d])=>`<symbol id="${id}" viewBox="0 0 24 24"><path fill-rule="${['codex','testcontainers'].includes(id)?'evenodd':'nonzero'}" d="${d}"/></symbol>`).join('');
const svg=(w,h,title,body)=>`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif"><title>${title}</title>${body}</svg>`;
const gradient=(id,colors,dir='x2="0" y2="1"')=>`<linearGradient id="${id}" ${dir}>${colors.map(([offset,color,alpha=1])=>`<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`).join('')}</linearGradient>`;
const halo=(x,y,w,h,opacity)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="url(#halo)" opacity="${opacity}"/>`;
const plus=(x,y,c)=>group(x,y,path('M-5 0H5M0 -5V5',c.mid,1,'opacity=".65"'));
const css=`
  .trace { animation:draw 18s cubic-bezier(.38,0,.2,1) infinite;stroke-dasharray:100 100 }
  @keyframes draw{0%{stroke-dashoffset:100;opacity:0}5%{opacity:1}29%,62%{stroke-dashoffset:0;opacity:.96}87%,100%{stroke-dashoffset:-100;opacity:0}}
  .material{animation:cast 18s ease-in-out infinite}
  @keyframes cast{0%,8%,100%{opacity:.24;transform:translateY(3px)}29%,64%{opacity:.86;transform:translateY(0)}90%{opacity:.24;transform:translateY(3px)}}
  .anchors{animation:attach 18s ease-in-out infinite}
  @keyframes attach{0%,87%,100%{opacity:.72}35%,63%{opacity:.06}}
  .sweep{animation:polish 18s linear infinite}
  @keyframes polish{from{transform:translateX(-270px)}to{transform:translateX(1270px)}}
  .pulse{stroke-dasharray:13 107;animation:flow 18s linear infinite}
  @keyframes flow{0%{stroke-dashoffset:14;opacity:0}1%{opacity:1}10%{stroke-dashoffset:-98;opacity:1}11%,100%{stroke-dashoffset:-106;opacity:0}}
  .relay{animation:relay 18s ease-in-out infinite;opacity:0}
  @keyframes relay{0%,21%,100%{opacity:0}8%{opacity:.085}}
  .beam{animation:beam 18s linear infinite;stroke-dasharray:7 93;opacity:0}
  @keyframes beam{0%{stroke-dashoffset:8;opacity:0}4%,24%{opacity:.68}30%,100%{stroke-dashoffset:-92;opacity:0}}
  .wave{animation:wave 26s ease-in-out infinite;opacity:0}
  @keyframes wave{0%,13%,100%{opacity:0}2.7%{opacity:.57}6%{opacity:.21}}
  .scan{animation:scan 26s linear infinite}
  @keyframes scan{0%{transform:translateX(-45px);opacity:0}6%,86%{opacity:.7}94%,100%{transform:translateX(907px);opacity:0}}
  .band{will-change:transform;text-rendering:geometricPrecision;animation:slip var(--duration) linear infinite}
  @keyframes slip{from{transform:translate3d(0,0,0)}to{transform:translate3d(var(--shift),0,0)}}
  .shine{animation:drift 24s ease-in-out infinite alternate}
  @keyframes drift{from{transform:translateX(-210px);opacity:.38}to{transform:translateX(230px);opacity:.87}}
  @media(prefers-reduced-motion:reduce){*{animation:none!important}.sweep,.pulse,.wave,.beam,.relay,.scan,.anchors{opacity:0}.material{opacity:.95}}
`;
// Closed custom outlines. Counters are punched out with the even-odd fill rule.
const letters={
 M:[80,'M0 84V0H18L40 35L62 0H80V84H64V26L40 62L16 26V84Z'],
 o:[54,'M0 21H54V84H0ZM14 35V70H40V35Z'],
 h:[54,'M0 0H14V21H54V84H40V35H14V84H0Z'],
 a:[54,'M0 21H54V84H0V46H40V34H0ZM14 58V71H40V58Z'],
 m:[80,'M0 84V21H80V84H66V35H47V84H33V35H14V84Z'],
 e:[54,'M0 21H54V59H14V71H54V84H0ZM14 34V47H40V34Z'],
 d:[54,'M0 21H40V0H54V84H0ZM14 35V70H40V35Z'],
 R:[65,'M0 0H63V51H44L66 84H47L25 51H16V84H0ZM16 15V36H47V15Z'],
 y:[54,'M0 21H14V70H40V21H54V105H0V92H40V84H0Z'],
 n:[54,'M0 21H54V84H40V35H14V84Z']
};
function lettering(c){
 let x=0, shapes='',layer='',guides='';
 for(const ch of 'Mohammed Rayan'){
   if(ch===' '){x+=21;continue}
   const [w,d]=letters[ch],delay='style="animation-delay:'+((x/930)*10.4-11).toFixed(2)+'s"';
   const ink=`<path d="${d}" fill-rule="evenodd"/>`;
   shapes+=group(x,0,ink);
   const anchors=[...d.matchAll(/[ML](\d+) (\d+)/g)].map(([,a,b])=>rect(a-2,b-2,4,4,c.bg,0,`stroke="${c.body}" stroke-width=".85"`)).join('');
   const y='MhdR'.includes(ch)?0:21;
   layer+=group(x,0,`<g class="material" ${delay} fill="url(#silver)">${ink}</g>`+path(d,c.ink,6,`class="beam" pathLength="100" stroke-opacity=".21" ${delay}`)+path(d,c.ink,2.15,`class="beam" pathLength="100" ${delay}`)+path(d,c.ink,1.35,`class="trace" pathLength="100" ${delay}`)+`<g class="anchors" ${delay}>${anchors}${rect(w-2,y-2,4,4,c.bg,0,'stroke="'+c.body+'"')}${rect(w-2,82,4,4,c.bg,0,'stroke="'+c.body+'"')}</g>`);
   guides+=path('M'+x+' -18V102 M'+(x+w)+' -18V102',c.mid,.7,'opacity=".2"');
   x+=w+10;
 }
 const scale=904/(x-10);
 return `<g transform="translate(48 53) scale(${scale})"><defs><mask id="mark" maskUnits="userSpaceOnUse" x="-2" y="-5" width="950" height="120"><g fill="white">${shapes}</g></mask></defs>
 ${guides}<g mask="url(#falloff)"><g class="sweep"><g transform="skewX(-11)" opacity=".21">${rect(-185,-45,390,200,'url(#glint)')}</g></g></g>
 <g fill="url(#hatch)" stroke="${c.mid}" stroke-width="1.1">${shapes}</g>${layer}
 <g mask="url(#mark)"><g class="sweep"><g transform="skewX(-11)">${rect(-111,-5,242,120,'url(#glint)')}</g></g></g></g>`;
}
function backdrop(c){
 const defs=`<defs>${symbols}
  ${gradient('silver',[[0,c.ink],[.45,c.ink,.92],[1,c.body,.86]])}
  ${gradient('glint',[[0,c.ink,0],[.14,c.ink,.024],[.28,c.ink,.11],[.41,c.ink,.205],[.5,c.ink,.25],[.59,c.ink,.205],[.72,c.ink,.11],[.86,c.ink,.024],[1,c.ink,0]],'x2="1" y2="0"')}
  ${gradient('verticalFade',[[0,'white',0],[.15,'white',.2],[.36,'white',.95],[.59,'white',.95],[.85,'white',.2],[1,'white',0]])}
  <mask id="falloff" maskUnits="userSpaceOnUse" x="-48" y="-45" width="1030" height="200">${rect(-48,-45,1030,200,'url(#verticalFade)')}</mask>
  ${gradient('rim',[[0,c.mid,.85],[.43,c.rim],[.8,c.rim,.6],[1,c.mid,.72]],'x2=".65" y2="1"')}
  ${gradient('tile',[[0,c.low],[1,c.tile]],'x2=".32" y2="1"')}
  ${gradient('fade',[[0,'white',0],[.095,'white'],[.905,'white'],[1,'white',0]],'x2="1" y2="0"')}
  ${gradient('mesh',[[0,'white',.15],[.12,'white',.95],[.26,'white',.04],[.45,'white',.52],[.65,'white',.24],[.78,'white',0],[1,'white',0]])}
  <radialGradient id="halo"><stop stop-color="${c.ink}"/><stop offset=".28" stop-color="${c.ink}" stop-opacity=".79"/><stop offset=".62" stop-color="${c.ink}" stop-opacity=".24"/><stop offset=".86" stop-color="${c.ink}" stop-opacity=".035"/><stop offset="1" stop-color="${c.ink}" stop-opacity="0"/></radialGradient>
  <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="${c.body}" stroke-width=".9" opacity=".73"/>${rect(0,0,5,5,c.ink,0,'opacity=".15"')}</pattern>
  <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">${path('M0 24V0H24',c.grid,1,'opacity=".18"')}<circle r="1.3" cx="1" cy="1" fill="${c.mid}" opacity=".52"/></pattern>
  <mask id="meshFade">${rect(0,0,1000,1000,'url(#mesh)')}</mask>
  <mask id="softEdge">${rect(26,959,948,270,'url(#fade)')}</mask>
  </defs><style>${css}</style>`;
 const lighting=halo(520,-18,710,230,.075)+`<g class="shine">${halo(509,109,445,144,.062)}</g><g mask="url(#meshFade)">${rect(16,16,968,900,'url(#grid)')}</g>`;
 const darkLighting=`<defs>${gradient('topFade',[[0,'white',0],[.035,'white',.55],[.095,'white']])}
 <mask id="topBlend" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="920">${rect(0,0,1000,920,'url(#topFade)')}</mask>
 <mask id="sideBlend" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="920">${rect(0,0,1000,920,'url(#fade)')}</mask></defs>
 <g mask="url(#topBlend)"><g mask="url(#sideBlend)">${lighting}</g></g>`;
 return defs+rect(0,0,1000,H,c.bg,c===themes.dark?0:20)+(c===themes.dark?darkLighting:lighting)+
 path('M22 53H978 M22 135H978',c.mid,.8,'opacity=".38"')+path('M24 73H976',c.mid,.8,'opacity=".28" stroke-dasharray="2 4"')+
 [48,952].map(x=>plus(x,53,c)+plus(x,135,c)).join('')+lettering(c)+
 txt(48,211,'I\u2019m a full-stack software engineer focused on backend development and DevOps.',23,c.body,450,'start',-.5);
}
function rule(c,y){
 return path('M48 '+y+'H952',c.rim,1,'opacity=".68"')+plus(48,y,c)+plus(952,y,c);
}
function architecture(c){
 const makeNode=(x,y,id,title,subtitle,phase)=>group(x,y,
   halo(0,0,133,111,.055)+`<g class="relay" style="animation-delay:${(phase-9)*2}s"><g transform="rotate(-11)">${halo(0,0,163,105,1)}</g></g>`+
   rect(-46,-42,92,92,c.shade,22,'opacity=".11"')+
   rect(-46,-46,92,92,'url(#tile)',22,'stroke="url(#rim)" stroke-width="1.5"')+
   rect(-42,-42,84,84,'none',18,'stroke="'+c.shine+'" stroke-opacity=".055"')+
   use(id,0,0,id==='react'?55:47,c.ink)+
   txt(0,79,title,23,c.ink,620,'middle',-.65)+txt(0,106,subtitle,18,c.body,400,'middle',-.16));
 function arrow(d,x,y,angle,phase){
   const attr=`pathLength="100" class="pulse" stroke-linecap="round" style="animation-delay:${(phase-9)*2}s"`;
   return path(d,c.wire,1.6,'stroke-linecap="round"')+
   path(d,c.ink,9,attr+' stroke-opacity=".09"')+path(d,c.ink,3.2,attr)+
   `<path transform="translate(${x} ${y}) rotate(${angle})" d="M-11 -5.5L0 0L-11 5.5" stroke="${c.body}" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
 }
 function pair(x1,x2,y,forward,back,go,reply){
   return arrow(`M${x1} ${y-15}H${x2}`,x2,y-15,0,go)+arrow(`M${x2} ${y+15}H${x1}`,x1,y+15,180,reply)+
     txt((x1+x2)/2,y-31,forward,17,c.body,450,'middle')+txt((x1+x2)/2,y+45,back,17,c.body,450,'middle');
 }
 return rule(c,261)+
 txt(48,331,'Schedlane',44,c.ink,650,'start',-1.9)+
 txt(48,372,'A multi-tenant scheduling platform for managing staff availability and bookings.',22,c.body,400,'start',-.36)+
 makeNode(130,483,'react','React','Booking form',-.4)+makeNode(500,483,'typescript','TypeScript','Fastify API',.43)+makeNode(870,483,'postgresql','PostgreSQL','Bookings & outbox',1.32)+
 pair(200,430,483,'Book a slot','Confirmation',0,2.7)+pair(570,800,483,'Save booking','Commit',.9,1.8)+
 arrow('M487 723V661Q487 639 509 639H836Q857 639 857 618V609',857,609,-90,2.4)+
 arrow('M883 609V644Q883 665 862 665H535Q513 665 513 687V723',513,723,90,3.3)+
 txt(685,624,'Poll outbox',17,c.body,450,'middle')+txt(685,696,'Booking event',17,c.body,450,'middle')+
 makeNode(130,792,'resend','Resend','Confirmation email',6.55)+makeNode(500,792,'nodedotjs','Node.js','Background worker',3.78)+makeNode(870,792,'rabbitmq','RabbitMQ','Event queue',4.68)+
 pair(200,430,792,'Accepted','Send email',7,6.1)+pair(570,800,792,'Publish','Deliver',4.25,5.2);
}
function stack(c){
 let content='';
 for(const [i,rail] of tracks.entries()){
   let x=0;
   const strip=rail.map(([id,s])=>{
     const t=group(x,0,use(id,15,0,28,c.body)+txt(42,6,s,18.5,c.body,500,'start',-.28));
     x+=Math.round(90+[...s].reduce((a,ch)=>a+(/[il.tI ]/.test(ch)?5:/[MWm@#]/.test(ch)?15:/[A-Z]/.test(ch)?12:10),0));
     return t;
   }).join('');
   const speed=[11,10,12,10.5][i];
   content+=group(66,1008+i*59,`<g class="band" style="--shift:-${x}px;--duration:${(x/speed).toFixed(3)}s;animation-direction:${i%2?'reverse':'normal'};animation-delay:-${[1.4,27.8,5.3,22.1][i]}s">${strip}${group(x,0,strip)}</g>`);
 }
 return rule(c,946)+`<g mask="url(#softEdge)">${content}</g>`;
}
function calendar(c){
 const total=sum(rows).toLocaleString('en-US');
 const n=Math.max(...rows.map(row=>row.length)), pitch=848/n;
 const width=+(pitch-3).toFixed(2);
 const colors=c===themes.dark?['#1b2531','#354e68','#56799b','#83a5c4','#bad4e9']:['#dedede','#bbbbbb','#939393','#656565','#393939'];
 const first=new Date(summary.start+'T00:00:00Z');
 const origin=first.getTime()-first.getUTCDay()*86400000;
 let grid='',months='',labels='',legend='',previous=-1;
 for(let x=0;x<n;x++){
   const date=new Date(origin+7*x*86400000);
   const left=+(x*pitch).toFixed(2);
   const month=date.getUTCMonth();
   if(month!==previous && (x>0 || date.getUTCDate()<23) && n-x>=2){
     months+=txt(left,-16,date.toLocaleString('en-US',{month:'short',timeZone:'UTC'}),16,c.body,445);
   }
   previous=month;
   let col='',lights='';
   for(let y=0;y<7;y++){
     const count=rows[y][x];
     if(count==null)continue;
     // Snapshot intensity ranges observed on 2026-12-31. Refresh uses GitHub's own levels.
     const level=summary.levels?.[y]?.[x]??(count===0?0:count<=8?1:count<=17?2:count<=26?3:4);
     col+=rect(0,y*16,width,13,colors[level],2.5);
     lights+=rect(0,y*16,width,13,c.ink,2.5,`opacity="${count?'.86':'.12'}"`);
   }
   const delay=((left+45)/952*.94*26-26-.70).toFixed(3);
   grid+=group(left,0,col+`<g class="wave" style="animation-delay:${delay}s">${lights}</g>`);
 }
 ['Mon','Wed','Fri'].forEach((day,i)=>{labels+=txt(-16,28+32*i,day,15.5,c.body,445,'end')});
 legend+=txt(0,0,'Less',15,c.mid,450);
 colors.forEach((v,i)=>{legend+=rect(42+17*i,-12,13,13,v,2.3)});
 legend+=txt(133,0,'More',15,c.mid,450);
 const radar=`<g class="scan">${halo(0,54,73,103,.06)}${path('M0 -4V113',c.ink,1.4,'opacity=".68"')}${rect(-3.5,-7,7,4,c.ink,1)}${rect(-3.5,112,7,4,c.ink,1)}</g>`;
 return rule(c,1246)+txt(48,1308,total+' contributions in the last year',24,c.ink,550,'start',-.55)+group(783,1306,legend)+group(106,1368,months+labels+grid+radar);
}
function languages(c){
 const ranking=Object.entries(summary.languages).sort(([a,v],[b,w])=>w-v||a.localeCompare(b));
 const total=ranking.reduce((s,[,n])=>s+n,0);
 if(!total)return '';
 const shown=ranking.length>5?[...ranking.slice(0,4),['Other',ranking.slice(4).reduce((s,entry)=>s+entry[1],0)]]:ranking;
 const col=904/shown.length;
 const bar=col-25;
 let body=txt(48,1536,'Most used languages',21,c.ink,575,'start',-.4)+txt(952,1536,total+' of '+summary.publicCount+' public repositories',17,c.mid,450,'end');
 shown.forEach(([label,count],i)=>{
   const share=count/total;
   const x=48+i*(904-bar)/Math.max(1,shown.length-1);
   body+=group(x,1580,txt(0,0,label,17.5,c.body,540,'start',-.3)+txt(bar,0,(100*share).toFixed(1)+'%',16.5,c.body,450,'end')+rect(0,15,bar,5,c.low,2.5)+rect(0,15,bar*share,5,c.body,2.5));
 });
 return body;
}
const repo='https://github.com/MhmdRayanm7/schedlane';
const links=[
 ['demo','Booking demo','https://schedlane.pages.dev/book/demo-barbers'],
 ['app','Live app','https://schedlane.pages.dev'],
 ['code','Source code',repo],
 ['docs','Architecture',repo+'/blob/main/docs/architecture.md'],
 ['contact','LinkedIn','https://www.linkedin.com/in/mohammed-rayan-a73465320/']
];
function save(name,content){writeFileSync('assets/'+name+'.svg',content+'\n')}
for(const [theme,c] of Object.entries(themes)){
 const body=backdrop(c)+architecture(c)+stack(c)+calendar(c)+languages(c);
 save('profile-'+theme,svg(1000,H,'Mohammed Rayan - Schedlane',body));
 for(const [name,label] of links){
   const x=109+label.length*4.9;
   save(name+'-'+theme,svg(200,54,label,txt(87,33,label,19,c.body,550,'middle',-.4)+group(x,26,path('M-6 6L6 -6M-5 -6H6V5',c.mid,1.9))));
 }
}
const picture=(name,alt,width)=>`<picture><source media="(prefers-color-scheme: light)" srcset="./assets/${name}-light.svg"><img src="./assets/${name}-dark.svg" width="${width}%" alt="${alt}"></picture>`;
const description='Mohammed Rayan, full-stack software engineer focused on backend development and DevOps. Schedlane connects a React booking form to a Fastify API and PostgreSQL. A Node.js worker uses RabbitMQ and Resend for confirmation emails. Includes tools I use or am learning, my contribution calendar and most used languages by repository count. View source code.';
const card=`<a href="${repo}">${picture('profile',description,100)}</a>`;
const nav=links.map(([name,label,url])=>`<a href="${url}">${picture(name,label,19)}</a>`).join('');
writeFileSync('README.md',`<div align="center">\n${card}<br>\n${nav}\n</div>\n`);
writeFileSync('preview.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mohammed Rayan</title>
<style>:root{color-scheme:light dark}body{margin:0 auto;padding:1.5vw;max-width:960px;background:${themes.dark.bg}}main{text-align:center;font-size:0}a:hover img{opacity:.85}@media(prefers-color-scheme:light){body{background:#f2f2f2}}</style><main>${card}<br>${nav}</main></html>`);
