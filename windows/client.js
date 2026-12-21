function providerSettings(){
 if(guest)return card('Live quotes','Sign in locally to save a Twelve Data API key.')
 return card('Twelve Data quotes','<p>'+(feed?'Key saved. Tracked quotes refresh on launch.':'Daily market updates work without a key.')+' Quotes depend on your exchange subscriptions and API limits. Windows protects your saved key.</p><label>API key<input id="providerKey" type="password" autocomplete="off"></label>'+btn('Save key and refresh','saveProvider(false)','primary')+(feed?btn('Remove key','saveProvider(true)')+btn('Refresh tracked stocks','loadSet(tracked())')+btn(polling?'Stop automatic quotes':'Refresh every 5 minutes','togglePolling()'):''))
}
let polling=null
function togglePolling(){
 if(polling){clearInterval(polling);polling=null}
 else polling=setInterval(()=>{if(feed&&!busy&&tracked().length&&!document.hidden&&!$('modal').open&&!document.activeElement.matches('input,textarea,select'))loadSet(tracked())},300000)
 render()
}
async function saveProvider(remove){
 const value=$('providerKey').value.trim()
 if(!remove&&!value)return alert('Enter your Twelve Data API key.')
 const res=await fetch('/desktop-key',{method:remove?'DELETE':'PUT',body:value})
 if(!res.ok)return alert('Could not save this key. Check your sign-in and key format.')
 $('providerKey').value=''
 feed=!remove
 if(remove&&polling)togglePolling()
 statusMsg=remove?'Key removed.':'Key saved. Add a stock to your watchlist to check coverage.'
 render()
 if(feed&&tracked().length)await loadSet(tracked())
}
