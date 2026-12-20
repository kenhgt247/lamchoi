import {kind} from './rules.mjs'
export function weapon(g){
g=kind(g)
const c=['#40f9ff','#ff9248','#da81ff'][g], metal=['#daf5ff','#f6ba65','#ece3ff'][g]
return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 270">
<defs>
<linearGradient id="m" x2="0" y2="1"><stop stop-color="white"/><stop offset=".15" stop-color="${metal}"/><stop offset=".51" stop-color="#91a9c1"/><stop offset=".53" stop-color="#5b6d87"/><stop offset="1" stop-color="#202b42"/></linearGradient>
<linearGradient id="k" x2=".1" y2="1"><stop stop-color="#506781"/><stop offset=".18" stop-color="#172436"/><stop offset=".6" stop-color="#070d19"/><stop offset="1" stop-color="#33435a"/></linearGradient>
<filter id="l" x="-60%" y="-90%" width="220%" height="280%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g fill="url(#k)" stroke="#040917" stroke-width="4" stroke-linejoin="round">
<path d="M${g?16:115} 93H350V138H${g?16:115}Z"/>
<path d="M410 110H532L513 151 474 172 501 239 482 252H431L401 172H327L313 132Z"/>
<path fill="#172334" d="M398 153L434 178 459 239H438Z"/>
<path d="M348 160L361 193H412L415 167H396L392 180 367 179 362 156" fill="none" stroke="#42526a" stroke-width="9"/>
${g===1?'<path d="M223 136L303 140 279 239 212 228Z" fill="url(#m)"/><path d="M241 152L228 212M257 154L244 214M273 156L260 216" stroke-width="7"/>':''}
${g?'<path d="M497 91H587L630 61V192H602L573 137H492Z"/><path fill="url(#m)" d="M539 91L628 69V114H568Z"/>':''}
<path fill="url(#m)" d="M${g?110:152} 79L193 67H480L531 100 516 137H436L399 161H280L249 142H${g?110:152}Z"/>
<path d="M171 85H365L340 138H263L242 120H171Z"/>
<path d="M374 81H462L501 107 474 132H413L386 149H345Z"/>
<path fill="url(#m)" d="M385 85H451L462 94H403L380 137H361Z"/>
<path d="M205 66V52H439L452 67Z"/>
${g===2?'<path d="M267 55V16H300L319 27H412L441 14H469V57Z"/><path stroke="#e998ff" stroke-width="7" d="M280 18V52M450 18V52"/>':'<path d="M361 54L379 29H419L439 55Z"/>'}
${Array.from({length:13},(_,i)=>'<path stroke="#647890" stroke-width="6" d="M'+(212+i*11)+' 54v8"/>').join('')}
<g fill="${c}" stroke="none" filter="url(#l)">
<path d="M176 95H327L322 104H176Z M402 117L412 101H451L438 117Z M451 180L461 178 479 228H469Z"/>
${Array.from({length:5},(_,i)=>'<path d="M'+(262+i*13)+' 114h7l-7 15h-7Z"/>').join('')}
</g>
<g transform="translate(${g?8:97} 0)"><path d="M0 86H58L79 98V134L59 145H0Z"/><path stroke="${c}" stroke-width="6" d="M11 90V141M49 90V141" filter="url(#l)"/><path stroke="#8597b2" stroke-width="8" d="M24 88V143M67 99V132"/></g>
<circle cx="484" cy="112" r="6" fill="#a1b1c9"/><circle cx="330" cy="148" r="4" fill="#bac6da"/>
</g></svg>`}
