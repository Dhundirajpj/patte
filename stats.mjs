import {randomUUID} from 'node:crypto';

const updateTotals = `
if tonumber(ARGV[1]) > 0 or tonumber(ARGV[2]) > 0 then
  if redis.call('SET', KEYS[2], '1', 'NX', 'EX', 86400) then
    redis.call('HINCRBY', KEYS[1], 'hits', ARGV[1])
    redis.call('HINCRBY', KEYS[1], 'games', ARGV[2])
  end
end
return redis.call('HMGET', KEYS[1], 'hits', 'games')
`;

export function makeStats({url, token}){
  const enabled=Boolean(url&&token);
  let hits=0, games=0, totals=null, batch=null, inFlight=null, failed=false;
  async function commit(){
    if(!batch){
      batch={key:randomUUID(),hits,games};
      hits=0;games=0;
    }
    try{
      const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify(['EVAL',updateTotals,2,'patte:totals','patte:stats-batch:'+batch.key,batch.hits,batch.games]),
        signal:AbortSignal.timeout(2500)});
      const {result}=await response.json();
      if(!response.ok||!Array.isArray(result)||result.length!==2)throw Error('Stats service unavailable');
      totals={hits:Number(result[0]||0),games:Number(result[1]||0)};
      batch=null;
      failed=false;
    }catch{
      if(!failed)console.warn('Patte statistics could not reach storage. Retrying.');
      failed=true;
    }
  }
  function flush(){
    if(!enabled)return Promise.resolve();
    inFlight??=commit().finally(()=>{inFlight=null;});
    return inFlight;
  }
  if(enabled){void flush();setInterval(flush,30000).unref();}
  return {
    hit(){if(enabled)hits++;},
    game(){if(enabled)games++;},
    snapshot(){return totals;},
    flush,
    async drain(){
      if(inFlight)await inFlight;
      if(batch||hits||games)await flush();
      if(hits||games)await flush();
    }
  };
}
