// Keep a local trigger on the weapon clock. Never replay a long stall or a
// previous press. Each accepted shot advances player.t by its upgraded delay.
export function burst(player, now, since, shoot) {
 let count=0
 while(since<=now && player.n && player.t<=now && count<5){
  const due=Math.max(player.t,since,now-400)
  if(!shoot(due)||player.t<=due)break
  count++
 }
 return count
}
