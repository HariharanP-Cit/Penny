async function forecast(series){
 if(series.length<100)throw Error('At least 100 daily closes required')
 const tf=globalThis.tf
 await tf.setBackend('cpu')
 const returns=series.slice(1).map((p,i)=>Math.log(p/series[i])),train=returns.slice(0,-20)
 const scale=Math.sqrt(train.reduce((sum,x)=>sum+x*x,0)/train.length)||1
 const xs=[],ys=[]
 for(let i=12;i<returns.length;i++){
 xs.push(returns.slice(i-12,i).map(x=>[x/scale]))
 ys.push([returns[i]/scale])
 }
 let model=tf.sequential(),a=tf.tensor3d(xs.slice(0,-20)),b=tf.tensor2d(ys.slice(0,-20)),optimizer=tf.train.adam(.01)
 try{
 model.add(tf.layers.lstm({units:8,inputShape:[12,1],kernelInitializer:tf.initializers.glorotUniform({seed:31}),recurrentInitializer:tf.initializers.glorotUniform({seed:72})}))
 model.add(tf.layers.dense({units:1,kernelInitializer:tf.initializers.glorotUniform({seed:91})}))
 model.compile({optimizer,loss:'meanSquaredError'})
 await model.fit(a,b,{epochs:6,batchSize:32,shuffle:false,yieldEvery:'batch'})
 const pred=tf.tidy(()=>Array.from(model.predict(tf.tensor3d([...xs.slice(-20),returns.slice(-12).map(x=>[x/scale])])).dataSync()))
 let mae=0,base=0
 for(let j=0;j<20;j++){
 let p=series.at(j-21),actual=series.at(j-20)
 mae+=Math.abs(actual-p*Math.exp(pred[j]*scale))/20;base+=Math.abs(actual-p)/20
 }
 let next=series.at(-1)*Math.exp(pred[20]*scale)
 if(!Number.isFinite(next))throw Error('Unstable estimate')
 return {next,mae,base}
 }finally{model.dispose();optimizer.dispose();a.dispose();b.dispose()}
}
