import {liveRequest} from './live.js';
import {experiencesRequest} from './experiences.js';

export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if(path.startsWith('/api/live/v1/')) return liveRequest(request,env.DB);
    if(path.startsWith('/api/experiences/v1/')) return experiencesRequest(request,env.DB);
    if(request.method!=='GET'&&request.method!=='HEAD') return new Response(null,{status:405});
    return env.ASSETS.fetch(request);
  },
};
