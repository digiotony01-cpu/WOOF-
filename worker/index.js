import {liveRequest} from './live.js';

export default {
  async fetch(request,env) {
    if(new URL(request.url).pathname.startsWith('/api/live/v1/')) return liveRequest(request,env.DB);
    if(request.method!=='GET'&&request.method!=='HEAD') return new Response(null,{status:405});
    return env.ASSETS.fetch(request);
  },
};
