// Tabler Icons v3.51.0, MIT; see THIRD_PARTY_NOTICES.md.
const paths={
 calendar:['M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12','M16 3v4','M8 3v4','M4 11h16'],
 clock:['M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0','M12 7v5l3 3'],
 x:['M18 6l-12 12','M6 6l12 12'],check:['M5 12l5 5l10 -10']
} as const;
export function pickerIcon(document:Document,name:keyof typeof paths){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [key,value] of Object.entries({width:'16',height:'16',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
 for(const d of paths[name]){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);}
 return svg;
}
