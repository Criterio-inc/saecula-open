// Städar stilmallarna: tar bort regler för klasser som inte längre finns i koden och, med --type, höjer för små textstorlekar.
import {readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import postcss from 'postcss';
const files=process.argv.slice(2).filter(a=>!a.startsWith('--')),raise=process.argv.includes('--type');
const walk=d=>readdirSync(d).flatMap(f=>{const p=`${d}/${f}`;return statSync(p).isDirectory()?walk(p):/\.tsx?$/.test(p)?[p]:[];});
const source=walk('src').map(f=>readFileSync(f,'utf8')).join('\n')+readFileSync('index.html','utf8'),gone=new Set();
const used=name=>{if(new RegExp(`(^|[^\\w-])${name}([^\\w-]|$)`,'m').test(source))return true;for(let i=name.lastIndexOf('-');i>0;i=name.lastIndexOf('-',i-1))if(source.includes(`${name.slice(0,i+1)}\${`))return true;return source.includes(`\`status \${`)&&['loading','ready','failed'].includes(name);};
const alive=selector=>[...selector.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].every(([,name])=>{if(used(name))return true;gone.add(name);return false;});
const size=n=>n<=10?12:n<=11.5?13:n<=12.5?13.5:n<=13?14:n;
for(const file of files){
 const root=postcss.parse(readFileSync(file,'utf8'));
 root.walkRules(rule=>{if(rule.parent?.type==='atrule'&&/keyframes/.test(rule.parent.name))return;const keep=rule.selectors.filter(alive);if(!keep.length)rule.remove();else if(keep.length<rule.selectors.length)rule.selectors=keep;});
 root.walkAtRules(rule=>{if(rule.nodes&&!rule.nodes.length)rule.remove();});
 if(raise)root.walkDecls(/^font(-size)?$/,decl=>{decl.value=decl.value.replace(/^(.*?)(\d+(?:\.\d+)?)px/,(_,a,n)=>`${a}${size(Number(n))}px`);});
 writeFileSync(file,root.toString());
}
console.log('borttagna klasser:',[...gone].sort().join(' '));
