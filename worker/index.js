import {billingRequest} from './billing.js';
import {friendsRequest} from './friends.js';
import {liveRequest} from './live.js';
import {experiencesRequest} from './experiences.js';
import {territoriesRequest} from './territories.js';
import {sosRequest} from './sos.js';

export default {
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname;
    if(path.startsWith('/api/billing/v1/')) return billingRequest(request,env);
    if(path.startsWith('/api/territories/v1/')) return territoriesRequest(request,env.DB);
    if(path.startsWith('/api/friends/v1/')) return friendsRequest(request,env.DB);
    if(path.startsWith('/api/sos/v1/')) return sosRequest(request,env,ctx);
    if(path.startsWith('/api/live/v1/')) return liveRequest(request,env.DB);
    if(path.startsWith('/api/experiences/v1/')) return experiencesRequest(request,env.DB);
    if(request.method!=='GET'&&request.method!=='HEAD') return new Response(null,{status:405});
    return env.ASSETS.fetch(request);
  },
};
