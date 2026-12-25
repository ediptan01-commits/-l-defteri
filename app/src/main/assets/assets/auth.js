const AUTH_CONFIG_URL='config.json';
let authConfig={supabaseUrl:'',supabaseAnonKey:'',redirectUri:'olcudefteri://auth-callback'};
let authSession=JSON.parse(localStorage.getItem('od_auth')||'null');

async function loadAuthConfig(){
  try{
    if(window.AndroidAuth&&AndroidAuth.getSupabaseConfig){
      const raw=AndroidAuth.getSupabaseConfig();
      if(raw){authConfig=JSON.parse(raw);return;}
    }
  }catch(_){ }
  try{
    const r=await fetch(AUTH_CONFIG_URL+'?v=5',{cache:'no-store'});
    if(r.ok) authConfig=await r.json();
  }catch(_){ }
}

const authConfigured=()=>!!(authConfig.supabaseUrl&&authConfig.supabaseAnonKey&&!authConfig.supabaseUrl.includes('YOUR-PROJECT')&&!authConfig.supabaseAnonKey.includes('YOUR_SUPABASE'));
function authMsg(t,ok=false){const e=document.getElementById('authStatus');if(e){e.textContent=t;e.style.color=ok?'#166534':'';}}
function authShow(){document.querySelectorAll('main').forEach(x=>x.classList.add('hide'));const a=document.getElementById('auth');if(a)a.classList.remove('hide');renderAuth();}
function renderAuth(){const card=document.getElementById('accountCard'),email=document.getElementById('accountEmail');if(!card)return;if(authSession){card.classList.remove('hide');if(email)email.textContent=authSession.email||'';}else card.classList.add('hide');}
function saveAuthSession(s){
  const previousId=authSession?.user?.id||authSession?.user_id||'';
  authSession=s||null;
  if(s)localStorage.setItem('od_auth',JSON.stringify(s));else localStorage.removeItem('od_auth');
  renderAuth();
  updateAccountButton();
  const nextId=authSession?.user?.id||authSession?.user_id||'';
  if(previousId!==nextId&&typeof window.switchLocalAccount==='function')window.switchLocalAccount(nextId);
}
function updateAccountButton(){
  const b=document.getElementById('accountBtn');
  if(!b)return;const label=b.querySelector('small');if(label)label.textContent=authSession?.email?'Hesabım':'Giriş';else b.textContent=authSession?.email?'Hesabım':'Giriş yap';b.classList.toggle('signedIn',!!authSession?.email);b.title=authSession?.email||'Hesap';
}
async function restoreAuthSession(){
  if(!authSession?.refresh_token||!authConfigured()){updateAccountButton();renderAuth();return;}
  try{
    const j=await supa('/auth/v1/token?grant_type=refresh_token',{
      method:'POST',body:JSON.stringify({refresh_token:authSession.refresh_token})
    });
    if(!j.access_token)throw new Error('Oturum yenilenemedi.');
    let user=j.user||null;
    if(!user){try{user=await supa('/auth/v1/user',{headers:{'Authorization':'Bearer '+j.access_token}});}catch(_){}}
    saveAuthSession({email:user?.email||authSession.email||'Hesap',access_token:j.access_token,refresh_token:j.refresh_token||authSession.refresh_token,user:user||authSession.user||null});
    authMsg('Hesabın otomatik olarak açıldı.',true);
  }catch(e){
    // Yalnızca sunucu oturumu gerçekten reddederse çıkış yap. İnternet yoksa oturum ve veriler yerinde kalsın.
    if(e&&(e.status===400||e.status===401||e.status===403))saveAuthSession(null);
    else{updateAccountButton();renderAuth();}
  }
}
function goGuest(){
  localStorage.setItem('od_guest','1');
  show('home');
}

async function supa(path,opts={}){
  if(!authConfigured())throw new Error('Hesap sistemi henüz sunucuya bağlanmadı.');
  const h=Object.assign({'apikey':authConfig.supabaseAnonKey,'Content-Type':'application/json'},opts.headers||{});
  const r=await fetch(authConfig.supabaseUrl+path,Object.assign({},opts,{headers:h}));
  const j=await r.json().catch(()=>({}));
  if(!r.ok){
    const msg=j.msg||j.message||j.error_description||j.error||`Sunucu hatası (${r.status})`;
    const err=new Error(msg);err.status=r.status;throw err;
  }
  return j;
}

function validateAuthFields(){
  const email=(document.getElementById('authEmail')?.value||'').trim();
  const password=document.getElementById('authPassword')?.value||'';
  if(!email)return {error:'E-posta adresini yaz.'};
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {error:'Geçerli bir e-posta adresi yaz.'};
  if(!password)return {error:'Şifreni yaz.'};
  if(password.length<6)return {error:'Şifre en az 6 karakter olmalı.'};
  return {email,password};
}

async function emailLogin(signup){
  const v=validateAuthFields();
  if(v.error){authMsg(v.error);return;}
  if(!authConfigured()){authMsg('Hesap sistemi hazır değil. Supabase bağlantısını kontrol ediyoruz.');return;}
  authMsg(signup?'Hesap oluşturuluyor...':'Giriş yapılıyor...');
  try{
    if(signup){
      const j=await supa('/auth/v1/signup',{
        method:'POST',
        body:JSON.stringify({email:v.email,password:v.password,options:{emailRedirectTo:authConfig.redirectUri}})
      });
      if(j.access_token){
        saveAuthSession({email:j.user?.email||v.email,access_token:j.access_token,refresh_token:j.refresh_token||'',user:j.user||null});
        authMsg('Hesap oluşturuldu ve giriş yapıldı.',true);
      }else{
        authMsg('Hesap oluşturuldu. E-postana gelen doğrulama bağlantısına dokun. Doğrulamadan sonra uygulamaya geri döneceksin.',true);
      }
    }else{
      const j=await supa('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:v.email,password:v.password})});
      saveAuthSession({email:j.user?.email||v.email,access_token:j.access_token,refresh_token:j.refresh_token||'',user:j.user||null});
      authMsg('Giriş başarılı.',true);
    }
  }catch(e){
    const m=e?.message||'İşlem başarısız.';
    if(/invalid login credentials/i.test(m))authMsg('E-posta veya şifre yanlış.');
    else if(/email not confirmed/i.test(m))authMsg('E-posta adresini doğrulaman gerekiyor. Gelen kutunu kontrol et.');
    else if(/already registered|already exists|user already/i.test(m))authMsg('Bu e-posta zaten kayıtlı. E-POSTA İLE GİRİŞ YAP seçeneğini kullan.');
    else authMsg(m);
  }
}

async function handleEmailCallback(uri){
  try{
    const hash=uri.includes('#')?uri.split('#')[1]:'';
    const query=uri.includes('?')?uri.split('?')[1].split('#')[0]:'';
    const hp=new URLSearchParams(hash),qp=new URLSearchParams(query);
    const error=hp.get('error_description')||qp.get('error_description');
    if(error){authShow();authMsg(decodeURIComponent(error.replace(/\+/g,' ')));return true;}
    const at=hp.get('access_token'),rt=hp.get('refresh_token'),code=qp.get('code'),tokenHash=qp.get('token_hash'),type=qp.get('type');
    if(at){
      let user=null;try{user=await supa('/auth/v1/user',{headers:{'Authorization':'Bearer '+at}});}catch(_){ }
      saveAuthSession({email:user?.email||'Hesap',access_token:at,refresh_token:rt||'',user:user||null});
      authShow();authMsg('E-posta doğrulandı. Giriş başarılı.',true);return true;
    }
    if(code){
      // Email confirmation links may return a PKCE code. Exchange it if a verifier exists.
      const verifier=localStorage.getItem('od_email_pkce_verifier');
      if(verifier){
        const r=await fetch(authConfig.supabaseUrl+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{'apikey':authConfig.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify({auth_code:code,code_verifier:verifier})});
        const j=await r.json().catch(()=>({}));
        localStorage.removeItem('od_email_pkce_verifier');
        if(!r.ok)throw new Error(j.msg||j.message||j.error_description||'E-posta doğrulaması tamamlanamadı.');
        saveAuthSession({email:j.user?.email||'Hesap',access_token:j.access_token,refresh_token:j.refresh_token||'',user:j.user||null});
        authShow();authMsg('E-posta doğrulandı. Giriş başarılı.',true);return true;
      }
    }
    if(tokenHash&&type){
      const r=await supa('/auth/v1/verify',{method:'POST',body:JSON.stringify({token_hash:tokenHash,type})});
      if(r.access_token){saveAuthSession({email:r.user?.email||'Hesap',access_token:r.access_token,refresh_token:r.refresh_token||'',user:r.user||null});authShow();authMsg('E-posta doğrulandı. Giriş başarılı.',true);return true;}
    }
  }catch(e){authShow();authMsg(e.message||'E-posta doğrulaması tamamlanamadı.');return true;}
  return false;
}

let syncRunning=null,syncAgain=false;
async function fetchRemoteData(uid){
  const remote=await supa('/rest/v1/user_data?select=data,updated_at&user_id=eq.'+encodeURIComponent(uid),{headers:{'Authorization':'Bearer '+authSession.access_token}});
  const row=Array.isArray(remote)?remote[0]:null;
  return row?.data&&Array.isArray(row.data.projects)?row.data:null;
}
// Kayıt bazlı senkronizasyon: buluttaki veriyi çek, cihazdakiyle öğe öğe birleştir, sonucu iki tarafa da yaz.
async function syncData(showSuccess=false){
  if(!authSession?.access_token)return authMsg('Önce giriş yap.');
  if(!authConfigured())return authMsg('Bulut yedekleme için Supabase bağlantısı gerekli.');
  const uid=authSession.user?.id||authSession.user_id;
  if(!uid)return authMsg('Hesap kimliği alınamadı. Lütfen tekrar giriş yap.');
  if(syncRunning){syncAgain=true;return syncRunning;}
  syncRunning=(async()=>{
    try{
      const remote=await fetchRemoteData(uid);
      // Ağ beklenirken yapılan düzenlemeler de dahil olsun diye birleştirme await'ten sonra yapılır.
      const local=window.stampAppData?window.stampAppData():(window.getAppData?window.getAppData():{projects:[]});
      const merged=remote&&window.OdSync?window.OdSync.mergeData(local,remote):local;
      if(merged!==local&&window.setAppData)window.setAppData(merged);
      const payload={user_id:uid,data:window.getAppData?window.getAppData():merged,updated_at:new Date().toISOString()};
      await supa('/rest/v1/user_data?on_conflict=user_id',{
        method:'POST',headers:{'Authorization':'Bearer '+authSession.access_token,'Prefer':'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(payload)
      });
      if(showSuccess)authMsg('Veriler buluttaki kayıtlarla birleştirildi ve kaydedildi.',true);
    }catch(e){if(showSuccess)authMsg(e.message);}
    finally{syncRunning=null;if(syncAgain){syncAgain=false;setTimeout(()=>syncData(false),300);}}
  })();
  return syncRunning;
}
async function restoreCloudDataIfNeeded(){
  const uid=authSession?.user?.id||authSession?.user_id;
  if(!uid||!authSession?.access_token||!authConfigured())return;
  const hadProjects=!!(window.getAppData&&window.getAppData()?.projects?.length);
  await syncData(false);
  if(!hadProjects&&window.getAppData&&window.getAppData()?.projects?.length)authMsg('Bulut verilerin geri yüklendi.',true);
}

function googleLogin(){
  try{localStorage.removeItem('od_google_login_started');}catch(_){}
  if(!authConfigured())return authMsg('Google girişi için Supabase bağlantısı hazır değil.');
  if(window.AndroidAuth&&AndroidAuth.startNativeGoogleSignIn){AndroidAuth.startNativeGoogleSignIn(authConfig.googleWebClientId);authMsg('Google hesabı seçiliyor...',true);return;}
  const u=authConfig.supabaseUrl+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(authConfig.redirectUri);
  try{ location.href=u; }catch(_){ window.AndroidAuth?.openExternal?.(u); }
}

// Giriş sunucusu (Supabase) erişilebilir mi? Proje duraklatılmışsa tarayıcıda ölü sayfa açmak yerine net mesaj ver.
async function authServerReachable(){
  if(!authConfigured())return {ok:false,msg:'Google girişi için sunucu bağlantısı yapılandırılmamış.'};
  try{
    const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
    const t=setTimeout(()=>ctrl&&ctrl.abort(),8000);
    const r=await fetch(authConfig.supabaseUrl.replace(/\/+$/,'')+'/auth/v1/health',{headers:{apikey:authConfig.supabaseAnonKey},cache:'no-store',signal:ctrl?.signal});
    clearTimeout(t);
    if(r.status>=500)return {ok:false,msg:'Giriş sunucusu şu an yanıt vermiyor (hata '+r.status+'). Biraz sonra tekrar dene.'};
    return {ok:true};
  }catch(_){
    if(navigator.onLine===false)return {ok:false,msg:'İnternet bağlantısı yok. Bağlanıp tekrar dene. Verilerin telefonda güvende.'};
    return {ok:false,msg:'Giriş sunucusuna ulaşılamıyor. Sunucu geçici olarak kapalı olabilir; uygulamayı girişsiz kullanmaya devam edebilirsin, verilerin telefonda kaydedilir.'};
  }
}
async function startBrowserLoginChecked(){
  authMsg('Giriş sunucusu kontrol ediliyor...',true);
  const st=await authServerReachable();
  if(!st.ok){authShow();authMsg(st.msg);return;}
  authMsg('Tarayıcıdan güvenli Google girişi açılıyor...',true);
  if(window.AndroidAuth&&AndroidAuth.startBrowserGoogleSignIn){AndroidAuth.startBrowserGoogleSignIn();return;}
  googleLogin();
}
window.syncData=syncData;window.restoreCloudDataIfNeeded=restoreCloudDataIfNeeded;Object.defineProperty(window,'authSession',{get:()=>authSession});window.getSupabaseConfig=()=>authConfig;
window.authNativeGoogleResult=function(raw){
  try{
    const payload=typeof raw==='string'?JSON.parse(raw):raw;
    if(payload?.next==='browser'){
      startBrowserLoginChecked();return;
    }
    if(!payload?.ok){ authShow(); authMsg(payload?.error||'Google girişi tamamlanamadı.'); return; }
    const j=payload.session||{};
    if(!j.access_token) throw new Error('Google oturumu alınamadı.');
    let user=j.user||null;
    const finish=(u)=>{
      saveAuthSession({email:u?.email||'Google hesabı',access_token:j.access_token,refresh_token:j.refresh_token||'',user:u||null});
      authShow();
      authMsg('Google ile giriş başarılı.',true);
      restoreCloudDataIfNeeded();
    };
    if(user){ finish(user); return; }
    supa('/auth/v1/user',{headers:{'Authorization':'Bearer '+j.access_token}}).then(finish).catch(()=>finish(null));
  }catch(e){ authShow(); authMsg(e?.message||'Google girişi tamamlanamadı.'); }
};

window.authHandleCallback=async function(uri,verifier){
  try{
    const handled=await handleEmailCallback(uri);
    if(handled)return;
    const hash=uri.includes('#')?uri.split('#')[1]:'';
    const query=uri.includes('?')?uri.split('?')[1].split('#')[0]:'';
    const hp=new URLSearchParams(hash),qp=new URLSearchParams(query);
    const at=hp.get('access_token'),rt=hp.get('refresh_token'),code=qp.get('code');
    if(at){
      let user=null;try{user=await supa('/auth/v1/user',{headers:{'Authorization':'Bearer '+at}});}catch(_){ }
      saveAuthSession({email:user?.email||'Google hesabı',access_token:at,refresh_token:rt||'',user:user||null});authShow();authMsg('Google ile giriş başarılı.',true);return;
    }
    if(code&&verifier){
      authMsg('Google hesabı doğrulanıyor...');
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),10000);
      try{
        const r=await fetch(authConfig.supabaseUrl+'/auth/v1/token?grant_type=pkce',{
          method:'POST',
          signal:controller.signal,
          headers:{'apikey':authConfig.supabaseAnonKey,'Authorization':'Bearer '+authConfig.supabaseAnonKey,'Content-Type':'application/json'},
          body:JSON.stringify({auth_code:code,code_verifier:verifier})
        });
        const j=await r.json().catch(()=>({}));
        if(!r.ok)throw new Error(j.msg||j.message||j.error_description||j.error||`Google giriş kodu doğrulanamadı (${r.status}).`);
        if(!j.access_token)throw new Error('Google oturumu alınamadı.');
        let user=j.user||null;if(!user){try{user=await supa('/auth/v1/user',{headers:{'Authorization':'Bearer '+j.access_token}});}catch(_){ }}
        saveAuthSession({email:user?.email||'Google hesabı',access_token:j.access_token,refresh_token:j.refresh_token||'',user});
        authShow();authMsg('Google ile giriş başarılı.',true);
        await restoreCloudDataIfNeeded();
      }catch(e){
        if(e?.name==='AbortError')throw new Error('Google doğrulaması 10 saniyede yanıt vermedi. Tekrar deneyin.');
        throw e;
      }finally{clearTimeout(timer);}
    }
  }catch(e){authMsg(e.message||'Google girişi tamamlanamadı.');}
}

async function deleteAccount(){
  if(!authSession?.access_token)return authMsg('Önce hesabına giriş yap.');
  if(!confirm('Hesabın ve buluttaki verilerin kalıcı olarak silinsin mi? Bu işlem geri alınamaz.'))return;
  const cfg=window.getSupabaseConfig?.();
  if(!cfg?.supabaseUrl||!cfg?.supabaseAnonKey)return authMsg('Supabase bağlantısı hazır değil.');
  authMsg('Hesap ve bulut verileri siliniyor...');
  try{
    const r=await fetch(cfg.supabaseUrl+'/functions/v1/delete-account',{method:'POST',headers:{'Authorization':'Bearer '+authSession.access_token,'apikey':cfg.supabaseAnonKey,'Content-Type':'application/json'}});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||j.message||`Hesap silme sunucusu hata verdi (${r.status}).`);
    const uid=authSession.user?.id||authSession.user_id||'';
    if(uid)localStorage.removeItem('od5_user_'+uid);
    localStorage.removeItem('od5_migrated_'+uid);
    localStorage.removeItem('od_guest');
    saveAuthSession(null);
    if(window.setAppData)window.setAppData({activeId:null,projects:[]});
    authMsg('Hesabın ve verilerin silindi.',true);
    show('welcome');
  }catch(e){
    const msg=String(e?.message||e||'');
    if(/failed to fetch|networkerror|load failed/i.test(msg))authMsg('Hesap silme sunucusuna ulaşılamıyor. Supabase delete-account Edge Function dağıtılmış olmalı.');
    else authMsg(msg||'Hesap silinemedi.');
  }
}

const PRIVACY_POLICY_URL='https://ediptan01-commits.github.io/-l-defteri/privacy-policy.html';
function openPrivacyPolicy(){
  try{if(window.AndroidAuth?.openExternal){AndroidAuth.openExternal(PRIVACY_POLICY_URL);return;}}catch(_){}
  window.open(PRIVACY_POLICY_URL,'_blank');
}
// Reklam tercihleri düğmesi yalnızca Google'ın onay formunun gerektiği ülkelerde görünür (Android tarafı çağırır).
window.adPrivacyOptions=function(required){document.getElementById('adPrivacyBtn')?.classList.toggle('hide',!required);};

document.addEventListener('DOMContentLoaded',async()=>{
  await loadAuthConfig();
  const google=document.getElementById('googleBtn'); if(google){google.type='button';google.onclick=googleLogin;}
  document.getElementById('privacyPolicyBtn')?.addEventListener('click',openPrivacyPolicy);
  document.getElementById('adPrivacyBtn')?.addEventListener('click',()=>{try{window.AndroidAds?.showPrivacyOptions?.();}catch(_){}});
  try{window.adPrivacyOptions(!!window.AndroidAds?.privacyOptionsRequired?.());}catch(_){}
  document.getElementById('syncBtn')?.addEventListener('click',syncData);
  document.getElementById('logoutBtn')?.addEventListener('click',()=>{saveAuthSession(null);authMsg('Çıkış yapıldı.');show('welcome');});
  document.getElementById('deleteAccountBtn')?.addEventListener('click',deleteAccount);
  document.getElementById('accountBtn')?.addEventListener('click',authShow);
  updateAccountButton(); await restoreAuthSession(); if(authSession?.email){renderAuth();}
});
