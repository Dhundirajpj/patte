import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {makeStats} from '../stats.mjs';

test('Footer totals send aggregate increments once across a lost response',async()=>{
  const saved={hits:10,games:4}, submitted=new Set();
  let drop=true;
  const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    const [action,,numKeys,totalKey,batchKey,hits,games]=JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(action,'EVAL');
    assert.equal(numKeys,2);
    assert.equal(totalKey,'patte:totals');
    assert.equal(req.headers.authorization,'Bearer test-token');
    if((hits||games)&&!submitted.has(batchKey)){
      submitted.add(batchKey);
      saved.hits+=hits;
      saved.games+=games;
      if(drop){drop=false;res.destroy();return;}
    }
    res.end(JSON.stringify({result:[saved.hits,saved.games]}));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
    const stats=makeStats({url:'http://127.0.0.1:'+server.address().port,token:'test-token'});
    await stats.flush();
    assert.deepEqual(stats.snapshot(),{hits:10,games:4});
    stats.hit();stats.hit();stats.game();
    await stats.flush();
    assert.deepEqual(stats.snapshot(),{hits:10,games:4});
    stats.hit();
    await stats.drain();
    assert.deepEqual(stats.snapshot(),{hits:13,games:5});
    assert.equal(submitted.size,2);
    const restarted=makeStats({url:'http://127.0.0.1:'+server.address().port,token:'test-token'});
    await restarted.flush();
    assert.deepEqual(restarted.snapshot(),{hits:13,games:5});
  }finally{server.close();}
});
