(function(){
  var store = {}, subs = [];
  function clone(o){ return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function notify(){ setTimeout(function(){ subs.slice().forEach(function(s){ s(); }); }, 0); }
  function snap(path){ var d = store[path]; return { id: path.split('/').pop(), exists: !!d, data: function(){ return clone(d); }, metadata: {} }; }
  function kids(path){ var pre = path + '/'; return Object.keys(store).filter(function(k){ return k.indexOf(pre) === 0 && k.slice(pre.length).indexOf('/') < 0; }).sort(); }
  function query(path, ord, filters){
    function run(){ var docs = kids(path).map(snap).filter(function(d){ return (filters||[]).every(function(f){ var v = d.data()[f[0]]; return f[1] === '==' ? v === f[2] : true; }); });
      if (ord) docs.sort(function(a,b){ var x=a.data()[ord[0]], y=b.data()[ord[0]]; return (x<y?-1:x>y?1:0) * (ord[1]==='desc'?-1:1); });
      return { docs: docs, size: docs.length, empty: !docs.length, metadata: {}, docChanges: function(){ return []; } }; }
    return { path: path, where: function(f,o,v){ return query(path, ord, (filters||[]).concat([[f,o,v]])); }, orderBy: function(f,d){ return query(path,[f,d||'asc'],filters); }, limit: function(){ return query(path,ord,filters); },
      get: async function(){ return run(); },
      onSnapshot: function(next){ var fn=function(){ next(run()); }; subs.push(fn); fn(); return function(){ subs = subs.filter(function(s){ return s!==fn; }); }; },
      doc: function(id){ return db.doc(path + '/' + (id || ('m' + Math.random().toString(36).slice(2)))); },
      add: async function(d){ var r = db.doc(path + '/m' + Math.random().toString(36).slice(2)); await r.set(d); return r; } };
  }
  var db = { doc: function(path){ return { id: path.split('/').pop(), path: path,
      get: async function(){ return snap(path); },
      set: async function(d){ window.__writes.push('set ' + path); store[path] = clone(d); notify(); },
      update: async function(d){ if (!store[path]) throw { code: 'invalid_argument' }; window.__writes.push('update ' + path); (function merge(t, s){ Object.keys(s).forEach(function(k){ if (s[k] && typeof s[k]==='object' && !Array.isArray(s[k]) && t[k] && typeof t[k]==='object' && !Array.isArray(t[k])) merge(t[k], s[k]); else t[k] = clone(s[k]); }); })(store[path], d); notify(); },
      delete: async function(){ delete store[path]; notify(); },
      acquire: async function(){ return { acquired: true }; },
      onSnapshot: function(next){ var fn=function(){ next(snap(path)); }; subs.push(fn); fn(); return function(){ subs = subs.filter(function(s){ return s!==fn; }); }; },
      collection: function(sub){ return query(path + '/' + sub); } }; },
    collection: function(path){ return query(path); } };
  var me = { id: 'u_me', name: '김관리', avatarUrl: '', color: '#888', email: null, isOwner: true, canEdit: true };
  var user = { id: async function(){ return 'u_me'; }, canEdit: async function(){ return true; }, isOwner: async function(){ return true; }, can: async function(){ return true; }, me: async function(){ return me; }, name: async function(){ return me.name; },
    profiles: async function(ids){ var o={}; [].concat(ids).forEach(function(i){ o[i] = { id:i, name: i==='u_me'?'김관리':'', avatarUrl:'', color:'#888', email:null, isMe:i==='u_me' }; }); return o; }, search: async function(){ return []; } };
  window.__writes = []; window.__store = store;
  window.claude = { use: async function(n){ return n==='db'?db : n==='user'?user : n==='downloads'?{ save: async function(r){ window.__saved = r; } } : null; } };
  var now = '2026-11-01T00:00:00.000Z';
  store['accounts/u_me'] = { email: 'lee@hanbit-it.co.kr', name: '이영업', phone: '01012345678', company: '한빛아이티', salt: 'x', pwHash: 'x' };
  store['applications/u_me'] = { company: '한빛아이티', bizno: '123-45-67890', address: '서울시 강남구 테헤란로 1', phone: '02-555-0100', name: '이영업', title: '팀장', email: 'sales@hanbit-it.co.kr', type: '리셀러', products: ['Timely AI'], submittedAt: now };
  store['partners/u_me'] = { status: 'approved', tier: 'Registered', company: '한빛아이티', decidedAt: now };
  try { localStorage.setItem('tpn-session', 'lee@hanbit-it.co.kr'); } catch (e) {}
})();
