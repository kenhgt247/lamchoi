import {play} from './game.mjs'
export default {fetch(req,env){
 let url=new URL(req.url)
 if(url.pathname==='/api/room'&&req.method==='POST')return play(req,env.DB)
 if(url.pathname==='/')return Response.redirect(new URL('/duel',url),302)
 return env.ASSETS.fetch(req)
}}
