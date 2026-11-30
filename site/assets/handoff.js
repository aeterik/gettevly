// The helper's page. The link's code is the only key: it opens this one handoff and nothing else.
(function () {
  var c = window.TEVLY || {};
  var card = document.getElementById('card');
  var foot = document.getElementById('foot');
  var parts = location.pathname.split('/').filter(Boolean);
  var token = parts[1] || '';
  var data = null; // { kind, body, state }
  var busy = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function rpc(name, args) {
    return fetch(c.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: c.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }
  // "9:50 a.m.", and "today" or the day of the week.
  function when(iso) {
    var d = new Date(iso);
    var h = d.getHours(), m = d.getMinutes();
    var t = ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' a.m.' : ' p.m.');
    var now = new Date();
    var day = d.toDateString() === now.toDateString() ? 'today' : d.toLocaleDateString('en-GB', { weekday: 'long' });
    return 'Sent ' + day + ', ' + t;
  }
  function done(i) { return !!(data.state.done && data.state.done[String(i)]); }

  function ended(text) {
    card.innerHTML = '<h1>This link has ended</h1><p class="sub">' + esc(text || 'It was finished, taken back, or it is more than 14 days old.') + '</p>';
  }

  function render() {
    var b = data.body, s = data.state || {};
    var name = b.from || 'Someone';
    foot.textContent = 'Helping ' + name + ' carry less';
    document.title = b.title + ' · Tevly';
    var list = data.kind === 'list';
    var head =
      '<div class="from"><div class="face" aria-hidden="true">' + esc(name.charAt(0)) + '</div><div><b>' +
      esc(name) + (list ? ' sent you the ' + esc(b.title.toLowerCase()) : ' asked you') + '</b><span>' + esc(list && b.sub ? b.sub + '. ' + when(b.sent_at) : when(b.sent_at)) + '</span></div></div>';

    if (data.status === 'finished') {
      card.innerHTML = head + '<h1>' + esc(b.title) + '</h1><div class="msg">All done. Thank you! ' + esc(name) + ' can see it in Tevly.</div>';
      return;
    }
    if (s.declined_at && !s.accepted_at) {
      card.innerHTML = head + '<h1>' + esc(b.title) + '</h1><div class="msg grey">You said you can\'t this time. ' + esc(name) + ' can see that in Tevly.</div>' +
        '<button class="btn soft" id="undo">Actually, I\'ll do it</button>';
      document.getElementById('undo').onclick = function () { act('accept', {}); };
      return;
    }

    var single = !list && b.items.length === 1;
    var html = head + '<h1>' + esc(list ? b.title + ': ' + b.items.length + ' things' : b.title) + '</h1>';
    html += '<p class="sub">' + esc(list ? 'Tick each one as you buy it, and type what you paid.' : (b.sub || '')) + '</p>';
    html += '<div class="items">';
    b.items.forEach(function (it, i) {
      var on = done(i);
      var label = single ? 'Done' : it.t;
      var paid = s.paid && s.paid[String(i)] != null ? s.paid[String(i)] : '';
      html += '<label class="item' + (on ? ' done' : '') + '"><input type="checkbox" data-i="' + i + '"' + (on ? ' checked' : '') + '>' +
        '<span class="txt"><b>' + esc(label) + '</b>' +
        (single ? '' : '<span>' + esc(it.s || '') + (it.warn ? ' <span class="warn">' + esc(it.warn) + '</span>' : '') + '</span>') + '</span>' +
        (list && on ? '<span class="paid">' + esc(b.currency || '') + '<input inputmode="decimal" aria-label="What you paid for ' + esc(it.t) + '" data-p="' + i + '" value="' + esc(paid) + '" placeholder="0"></span>' : '') +
        '</label>';
    });
    html += '</div>';

    if (!list && !s.accepted_at) {
      html += '<button class="btn dark" id="yes">I\'ll do it</button><button class="btn soft" id="no">I can\'t this time</button>' +
        '<p class="small center">You can add a note or a photo when you tick it off.</p>';
    } else {
      html += '<label class="small" for="note">A note for ' + esc(name) + ' (if you like)</label>' +
        '<textarea class="note" id="note" maxlength="500" placeholder="' + (list ? 'For example: tomatoes were dear today, so I got half' : 'For example: got them at the mall, will drop them tonight') + '">' + esc(s.note || '') + '</textarea>' +
        '<button class="btn soft" id="send">Send the note</button>' +
        '<label class="btn soft photo" id="photoBtn">' + photoLabel(s) + '<input type="file" accept="image/*" id="photo" hidden></label>' +
        '<button class="btn dark" id="fin" style="margin-top:10px">' + (list ? 'I\'ve finished' : 'All done') + '</button>';
      if (list) html += '<p class="small center">Only this list is shared. The link stops working when it\'s done, or after 14 days.</p>';
    }
    html += '<p class="err" id="err" hidden></p>';
    card.innerHTML = html;

    card.querySelectorAll('input[type=checkbox]').forEach(function (el) {
      el.onchange = function () { act('tick', { i: Number(el.dataset.i), on: el.checked }); };
    });
    card.querySelectorAll('input[data-p]').forEach(function (el) {
      el.onchange = function () { act('price', { i: Number(el.dataset.p), amount: Number(String(el.value).replace(/[^0-9.]/g, '')) || 0 }, true); };
    });
    var yes = document.getElementById('yes'); if (yes) yes.onclick = function () { act('accept', {}); };
    var no = document.getElementById('no'); if (no) no.onclick = function () { act('decline', {}); };
    var send = document.getElementById('send');
    if (send) send.onclick = function () { act('note', { text: document.getElementById('note').value }, true, 'Sent to ' + name + '.'); };
    var photo = document.getElementById('photo');
    if (photo) photo.onchange = function () { if (photo.files && photo.files[0]) addPhoto(photo.files[0], name); };
    var fin = document.getElementById('fin');
    if (fin) fin.onclick = function () {
      var note = document.getElementById('note');
      var p = note && note.value.trim() && note.value !== (s.note || '') ? act('note', { text: note.value }, true) : Promise.resolve();
      p.then(function () { act('finish', {}); });
    };
  }

  function photoLabel(s) {
    var n = (s.photos || []).length;
    return n ? (n === 1 ? '1 photo added. Add another' : n + ' photos added. Add another') : 'Add a photo';
  }
  // Photos are made smaller on the helper's phone first, so they send quickly on any network.
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) { b ? resolve(b) : reject(new Error('no picture')); }, 'image/jpeg', 0.82);
        URL.revokeObjectURL(img.src);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  function addPhoto(file, name) {
    var btn = document.getElementById('photoBtn');
    var e = document.getElementById('err');
    if ((data.state.photos || []).length >= 5) { e.hidden = false; e.textContent = 'That is the most photos for one link.'; return; }
    btn.firstChild.textContent = 'Sending the photo…';
    shrink(file)
      .then(function (blob) {
        return fetch(c.url + '/functions/v1/handoff-photo', { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-handoff': token }, body: blob });
      })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (r) {
        data.state.photos = (data.state.photos || []).concat([r.path]);
        btn.firstChild.textContent = photoLabel(data.state);
        e.hidden = false; e.style.color = '#0F6B4C'; e.textContent = 'Photo sent to ' + name + '.';
      })
      .catch(function () {
        btn.firstChild.textContent = photoLabel(data.state);
        e.hidden = false; e.style.color = ''; e.textContent = 'The photo did not go through. Check your signal and try again.';
      });
  }

  function act(action, args, quiet, ok) {
    if (busy) return Promise.resolve();
    busy = true;
    return rpc('handoff_act', { p_token: token, p_action: action, p_data: args })
      .then(function (r) {
        busy = false;
        if (r.status === 'ended') return ended();
        data.state = r.state;
        if (r.status === 'finished') data.status = 'finished';
        if (!quiet) render();
        else if (ok) { var e = document.getElementById('err'); e.hidden = false; e.style.color = '#0F6B4C'; e.textContent = ok; }
      })
      .catch(function () {
        busy = false;
        var e = document.getElementById('err');
        if (e) { e.hidden = false; e.textContent = 'That did not go through. Check your signal and try again.'; }
      });
  }

  if (!/^[A-Za-z0-9]{16,40}$/.test(token) || !c.key || c.key.indexOf('PASTE') === 0) return ended('This link is not complete. Ask for it again.');
  rpc('handoff_open', { p_token: token })
    .then(function (r) {
      if (r.status === 'open' || r.status === 'finished') { data = r; render(); }
      else ended();
    })
    .catch(function () {
      card.innerHTML = '<h1>No signal?</h1><p class="sub">We could not open this. Check your connection and try again.</p><button class="btn dark" onclick="location.reload()">Try again</button>';
    });
})();
